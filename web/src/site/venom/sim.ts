/**
 * The symbiote's body, as a coverage field. It is not drawn here: this only decides where the black is and how thick it is, on a small grid; the shader
 * turns that field into a wet, lit surface. Two things feed the field:
 *  - tendrils: agents that crawl out of the portrait, steered by noise, pulsing forward and stalling, curling at the end, branching, reaching for each
 *    other, shedding droplets. Every point they lay down swells after it is laid, so a strand is thin at the tip and thick at the root.
 *  - a creeping front: once the tendrils are out, the black spreads from them across the figure at an uneven speed (a noise "appetite" map), so
 *    different parts are consumed at different times and the edge stays ragged.
 * Overlapping stamps add up rather than take the maximum, so strands that meet fuse into one surface instead of crossing.
 */

export const GRID_W = 176
/** How far below the chin the protected neck reaches, as a fraction of the picture's height. */
const NECK = 0.025
/** The head leans, so the jaw and neck sit to the right of the middle of the hair: the neck column is moved over by this much of the head's half-width. */
const NECK_SHIFT = 0.26
/** The whole takeover is played this much faster than the tuning time (the tuned run is about 9 seconds; this makes the takeover about 4 and the whole thing, with its ending, about 5). */
export const TIME_SCALE = 2.3

type Rng = () => number
function mulberry32(a: number): Rng {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 1D value noise (smooth, in 0..1), seeded by an offset. */
function noise1(x: number, o: number): number {
  const i = Math.floor(x)
  const f = x - i
  const h = (n: number) => {
    const s = Math.sin((n + o * 17.31) * 127.1) * 43758.5453
    return s - Math.floor(s)
  }
  const u = f * f * (3 - 2 * f)
  return h(i) * (1 - u) + h(i + 1) * u
}

/** 2D value noise for the appetite map. */
function noise2(x: number, y: number, o: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + o * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v
}

interface Pt {
  x: number
  y: number
  born: number
  r: number
}
interface Agent {
  pts: Pt[]
  x: number
  y: number
  ang: number
  born: number
  depth: number
  base: number // target radius, in cells
  maxLen: number
  speed: number
  phase: number
  curl: number
  state: 'grow' | 'idle' | 'retract'
  retract: boolean
  restAt: number
  seed: number
}
interface Drop {
  x: number
  y: number
  ang: number
  speed: number
  born: number
  r: number
}

export class SymbioteSim {
  readonly w = GRID_W
  readonly h: number
  /** What the shader reads, two bytes a cell: coverage, and how far the black there has turned into the final image. */
  readonly field: Uint8Array
  private readonly rev: Float32Array
  private readonly stamp: Float32Array
  private g: Float32Array
  private g2: Float32Array
  private readonly inside: Uint8Array
  private readonly allow: Uint8Array
  private readonly appetite: Float32Array
  /** 1 on the head, fading to 0 around it: the symbiote never goes there. */
  private readonly headW: Float32Array
  private readonly rows: number // the rows that can be seen: nothing is simulated below
  private readonly rng: Rng
  private agents: Agent[] = []
  private drops: Drop[] = []
  private seeds: { t: number; x: number; y: number; ang: number }[] = []
  private seedsDone = 0
  private readonly leaveHead: boolean
  private headBottom = -1
  private fx0 = 0
  private fx1 = 0
  private cx = 0
  private cy = 0
  private measureAt = 0
  /** Figures only: the black enters from the shoulder and arm borders at the top and from the bottom edge, and the front of it moves in toward the middle. */
  private sweep = false
  private sweepTop = 0
  private sweepHalf = 1
  t = 0
  covered = 0
  /** When the tendrils have taken enough that the last of the portrait gives way (seconds), or 0 while not decided. */
  finishAt = 0

  constructor(alpha: Uint8Array, aspect: number, visible: number, opts: { head?: boolean; seed?: number } = {}) {
    const seed = opts.seed ?? Math.floor(Math.random() * 1e9)
    this.leaveHead = opts.head !== false
    this.h = Math.round(GRID_W * aspect)
    const { w, h } = this
    this.rng = mulberry32(seed)
    this.field = new Uint8Array(w * h * 2)
    this.rev = new Float32Array(w * h)
    this.stamp = new Float32Array(w * h)
    this.g = new Float32Array(w * h)
    this.g2 = new Float32Array(w * h)
    this.inside = new Uint8Array(w * h)
    this.allow = new Uint8Array(w * h)
    this.appetite = new Float32Array(w * h)
    this.headW = new Float32Array(w * h)
    this.rows = Math.min(h, Math.ceil(h * visible) + 3)

    let sx = 0
    let sy = 0
    let n = 0
    for (let i = 0; i < w * h; i++) {
      const y = (i / w) | 0
      if (y < this.rows && alpha[i] > 128) {
        this.inside[i] = 1
        sx += i % w
        sy += y
        n++
      }
    }
    // the head (hair, face) is found from the silhouette: the top of it, and how wide it is just below. It is left alone.
    let y0 = -1
    for (let y = 0; y < this.rows && y0 < 0; y++) {
      let c = 0
      for (let x = 0; x < w; x++) if (alpha[y * w + x] > 128) c++
      if (c >= 3) y0 = y
    }
    const hH = h * 0.143
    let hasHead = false
    let ecx = 0
    let ecy = 0
    let erx = 1
    let ery = 1
    let neckBottom = 0
    if (this.leaveHead && y0 >= 0) {
      let xmin = w
      let xmax = 0
      for (let y = y0; y < Math.min(this.rows, y0 + Math.round(h * 0.075)); y++)
        for (let x = 0; x < w; x++)
          if (alpha[y * w + x] > 128) {
            if (x < xmin) xmin = x
            if (x > xmax) xmax = x
          }
      if (xmax > xmin) {
        hasHead = true
        ecx = (xmin + xmax) / 2
        erx = (xmax - xmin) / 2 + 3
        ery = hH / 2 + 1
        ecy = y0 + hH / 2
        this.headBottom = Math.round(y0 + hH)
        neckBottom = y0 + hH + h * NECK
      }
    }
    if (hasHead) {
      for (let y = 0; y < this.rows; y++)
        for (let x = 0; x < w; x++) {
          const e = Math.hypot((x - ecx) / erx, (y - ecy) / ery)
          // the neck and collar under the face: a narrow column, about the width of the face, a little below the chin (the shoulders on either side of it are still taken from the line of the chin), soft at its sides and its foot
          const nx = Math.abs(x - ecx - erx * NECK_SHIFT) / (erx * 0.55)
          const ny = (y - ecy) / (neckBottom - ecy)
          const ne = y <= ecy ? 0 : Math.pow(Math.pow(nx, 4) + Math.pow(ny, 4), 0.25) // a rounded box, not a hard-cornered one
          const m = Math.min(e, ne > 0 ? ne : 9)
          const t = Math.min(1, Math.max(0, (1.2 - m) / 0.3))
          this.headW[y * w + x] = t * t * (3 - 2 * t)
          if (m < 1.05 && this.inside[y * w + x]) {
            this.inside[y * w + x] = 0
            sx -= x
            sy -= y
            n--
          }
        }
    }
    this.fx0 = w
    this.fx1 = 0
    for (let i = 0; i < w * this.rows; i++)
      if (this.inside[i]) {
        const x = i % w
        if (x < this.fx0) this.fx0 = x
        if (x > this.fx1) this.fx1 = x
      }
    this.cx = n ? sx / n : w / 2
    this.cy = n ? sy / n : h / 4
    // allowed = the figure and a little way around it (a tendril may reach out into the air, but the front never does)
    const R = 4
    const tmp = new Uint8Array(w * h)
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < w; x++) {
        let m = 0
        for (let k = -R; k <= R && !m; k++) {
          const xx = x + k
          if (xx >= 0 && xx < w && this.inside[y * w + xx]) m = 1
        }
        tmp[y * w + x] = m
      }
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < w; x++) {
        let m = 0
        for (let k = -R; k <= R && !m; k++) {
          const yy = y + k
          if (yy >= 0 && yy < this.rows && tmp[yy * w + x]) m = 1
        }
        this.allow[y * w + x] = m
      }
    for (let i = 0; i < w * h; i++) if (this.headW[i] > 0.35) this.allow[i] = 0
    // appetite: a few big patches of hunger and a lot of small ones, so the black arrives unevenly
    const o = this.rng() * 100
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (!this.allow[i]) continue
        const f = 0.55 * noise2(x * 0.045, y * 0.045, o) + 0.3 * noise2(x * 0.11, y * 0.11, o + 3) + 0.15 * noise2(x * 0.3, y * 0.3, o + 9)
        this.appetite[i] = this.inside[i] ? 0.18 + 2.1 * f * f : 0
      }
    this.planSeeds()
    if (this.headBottom >= 0) {
      this.sweep = true
      this.sweepTop = this.headBottom
      this.sweepHalf = Math.max(1, (this.rows - 1 - this.headBottom) / 2)
    }
  }

  /** How far the front has come, in 0..1 from the nearest of the top and bottom borders (0) to the middle (1), plus a margin. */
  private front(t: number): number {
    return 0.12 + 0.98 * smooth(0.3, 5.4, t)
  }
  /** Where a row is: 0 at the shoulder line or the bottom edge, 1 at the middle. */
  private depthOf(y: number): number {
    const d = Math.min(y - this.sweepTop, this.rows - 1 - y) / this.sweepHalf
    return d < 0 ? 0 : d
  }

  private planSeeds() {
    const { w, rng } = this
    const edge: number[] = []
    for (let y = 2; y < this.rows - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        const i = y * w + x
        if (!this.inside[i]) continue
        if (!this.inside[i - 3] || !this.inside[i + 3] || !this.inside[i - 3 * w] || !this.inside[i + 3 * w]) edge.push(i)
      }
    const count = 30
    if (this.headBottom >= 0) {
      // A figure: it starts at the outer borders and goes in toward the middle, from both ends at once: down from the shoulders and the upper arms,
      // and up from the lower arms and the bottom edge of what is on show. Never at the neck.
      const half = (this.fx1 - this.fx0) / 2
      const bottom = this.rows - 6
      const sideCells = edge.filter((i) => {
        const x = i % w
        const y = (i / w) | 0
        return y > this.headBottom && y < bottom && Math.abs(x - this.cx) > half * 0.45
      })
      const lowEdge = edge.filter((i) => ((i / w) | 0) >= bottom)
      const span = this.rows - this.headBottom
      const top = sideCells.filter((i) => ((i / w) | 0) < this.headBottom + span * 0.42)
      const low = sideCells.filter((i) => ((i / w) | 0) > this.headBottom + span * 0.58).concat(lowEdge, lowEdge)
      const pick = (list: number[], k: number, n: number) => list[Math.min(list.length - 1, Math.floor(((k + rng() * 0.9) / n) * list.length))]
      const n = count / 2
      const add = (i: number | undefined, t: number) => {
        if (i === undefined) return
        const x = i % w
        const y = (i / w) | 0
        const toward = Math.atan2(this.cy - y, this.cx - x)
        this.seeds.push({ t, x, y, ang: toward + (rng() - 0.5) * 0.8 })
      }
      // each list is walked in order (the top one from the shoulders downward, the low one from the lowest edge upward), the two together, so the takeover meets in the middle
      top.sort((p, q) => ((p / w) | 0) - ((q / w) | 0) || p - q)
      low.sort((p, q) => ((q / w) | 0) - ((p / w) | 0) || p - q)
      for (let k = 0; k < n; k++) {
        if (top.length) add(pick(top, k, n), 0.2 + k * 0.1 + rng() * 0.12)
        if (low.length) add(pick(low, k, n), 0.24 + k * 0.1 + rng() * 0.12)
      }
    } else {
      // lettering: anywhere on the edge of a stroke
      for (let k = 0; k < count && edge.length; k++) {
        const i = edge[(rng() * edge.length) | 0]
        const x = i % w
        const y = (i / w) | 0
        this.seeds.push({ t: 0.2 + k * 0.08 + rng() * 0.2, x, y, ang: Math.atan2(this.cy - y, this.cx - x) + (rng() - 0.5) * 2.4 })
      }
    }
    this.seeds.sort((a, b) => a.t - b.t)
  }

  private spawn(x: number, y: number, ang: number, depth: number, parentLen = 0): void {
    if (this.agents.length > 150) return
    const rng = this.rng
    const root = depth === 0
    this.agents.push({
      pts: [],
      x,
      y,
      ang,
      born: this.t,
      depth,
      base: root ? 1.5 + rng() * 0.7 : Math.max(0.9, 1.4 - depth * 0.25 + rng() * 0.4),
      maxLen: root ? 90 + rng() * 120 : Math.max(16, (parentLen || 100) * (0.35 + rng() * 0.4)),
      speed: (root ? 52 : 42) + rng() * 26,
      phase: rng() * 20,
      curl: (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 1.3),
      state: 'grow',
      retract: depth > 0 && this.t < 4.2 && rng() < 0.3,
      restAt: 0,
      seed: rng() * 50,
    })
  }

  private allowed(x: number, y: number): boolean {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (!(xi >= 1 && xi < this.w - 1 && yi >= 1 && yi < this.rows - 1 && this.allow[yi * this.w + xi] === 1)) return false
    return !this.sweep || this.depthOf(yi) <= this.front(this.t) + 0.06
  }

  step(dtRaw: number): void {
    const total = Math.min(dtRaw, 1 / 12) * TIME_SCALE
    // small steps, so a strand moving fast still lays a continuous trail
    const n = Math.max(1, Math.ceil(total / 0.02))
    const sub = total / n
    for (let k = 0; k < n; k++) {
      this.t += sub
      this.tick(sub, this.t)
    }
    const t = this.t
    this.paint(t)
    this.creep(total, t)
    this.compose(total, t)

    if (t > this.measureAt) {
      this.measureAt = t + 0.25
      this.measure()
      if (!this.finishAt && ((t > 6.6 && this.covered > 0.965) || t > 8.0)) this.finishAt = t
    }
  }

  private tick(dt: number, t: number): void {
    const rng = this.rng

    while (this.seedsDone < this.seeds.length && this.seeds[this.seedsDone].t <= t) {
      const s = this.seeds[this.seedsDone++]
      this.spawn(s.x, s.y, s.ang, 0)
    }

    for (const a of this.agents) {
      if (a.state === 'grow') this.advance(a, dt, t)
      else if (a.state === 'idle' && a.retract && t > a.restAt && a.pts.length > 10) a.state = 'retract'
      if (a.state === 'retract') {
        const cut = Math.max(1, Math.round(dt * 70))
        a.pts.length = Math.max(8, a.pts.length - cut)
        if (a.pts.length <= Math.max(8, a.maxLen * 0.18)) {
          a.state = 'idle'
          a.retract = false
        }
      }
    }

    // droplets: beads thrown off a moving tip that slow, then take root as a small strand of their own
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]
      const age = t - d.born
      d.speed *= 1 - 2.6 * dt
      d.x += Math.cos(d.ang) * d.speed * dt
      d.y += Math.sin(d.ang) * d.speed * dt
      if (age > 0.9 || !this.allowed(d.x, d.y)) {
        if (this.allowed(d.x, d.y) && rng() < 0.7) this.spawn(d.x, d.y, d.ang + (rng() - 0.5), 2, 30)
        this.drops.splice(i, 1)
      }
    }
  }

  private advance(a: Agent, dt: number, t: number): void {
    const rng = this.rng
    const age = t - a.born
    const frac = a.pts.length / a.maxLen
    // extend in pulses: a lunge, a pause, a lunge; faster once under way, slower as it runs out of reach
    const pulse = Math.pow(Math.max(0, Math.sin(t * (2.3 + (a.seed % 1.7)) + a.phase)), 0.8)
    const sp = a.speed * (0.2 + 0.9 * pulse) * smooth(0, 0.5, age) * (1 - 0.8 * smooth(0.7, 1, frac))
    const wander = (noise1(t * 1.1 + a.phase, a.seed) - 0.5) * 8.5 + (noise1(t * 3.1 + a.phase * 2, a.seed + 3) - 0.5) * 4
    // near the end of its reach a tendril coils
    const coil = a.curl * smooth(0.55, 1, frac) * 2.3
    a.ang += (wander + coil) * dt
    // walls: head back toward the body when the figure ends
    const ax = a.x + Math.cos(a.ang) * 7
    const ay = a.y + Math.sin(a.ang) * 7
    if (!this.allowed(ax, ay)) {
      const want = Math.atan2(this.cy - a.y, this.cx - a.x)
      let d = want - a.ang
      d = Math.atan2(Math.sin(d), Math.cos(d))
      a.ang += d * Math.min(1, dt * 7)
    }
    // reach for another strand
    if (a.depth < 3 && ((t * 10 + a.seed) | 0) % 9 === 0) {
      const other = this.agents[(rng() * this.agents.length) | 0]
      if (other && other !== a && other.pts.length > 8) {
        const p = other.pts[(rng() * other.pts.length) | 0]
        const dx = p.x - a.x
        const dy = p.y - a.y
        const dist = Math.hypot(dx, dy)
        if (dist < 34 && dist > 4) {
          let d = Math.atan2(dy, dx) - a.ang
          d = Math.atan2(Math.sin(d), Math.cos(d))
          a.ang += d * Math.min(1, dt * 3.2)
        }
      }
    }

    const step = sp * dt
    const nx = a.x + Math.cos(a.ang) * step
    const ny = a.y + Math.sin(a.ang) * step
    if (!this.allowed(nx, ny)) {
      a.ang += Math.PI * 0.6 * (rng() < 0.5 ? -1 : 1)
    } else {
      a.x = nx
      a.y = ny
    }

    const last = a.pts[a.pts.length - 1]
    if (!last || Math.hypot(a.x - last.x, a.y - last.y) >= 1.35) {
      const i = a.pts.length
      // knots and necks along the strand
      const lump = 0.7 + 0.6 * noise1(i * 0.17, a.seed + 11)
      a.pts.push({ x: a.x, y: a.y, born: t, r: a.base * lump * (1 - 0.35 * smooth(0.6, 1, i / a.maxLen)) })
      if (a.pts.length >= a.maxLen) {
        a.state = 'idle'
        a.restAt = t + 0.5 + rng() * 0.9
      }
    }

    // branch, and shed beads
    if (a.depth < 3 && a.pts.length > 16 && rng() < dt * (a.depth === 0 ? 0.95 : 0.5) * (t < 6 ? 1 : 0.3)) {
      const p = a.pts[Math.max(0, a.pts.length - 1 - ((rng() * 14) | 0))]
      this.spawn(p.x, p.y, a.ang + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.8), a.depth + 1, a.maxLen)
    }
    if (a.depth < 4 && a.pts.length > 10 && t < 6.5 && this.agents.length < 150 && rng() < dt * (a.depth < 2 ? 1.5 : 0.7)) {
      const p = a.pts[Math.max(0, a.pts.length - 1 - ((rng() * 24) | 0))]
      this.spawn(p.x, p.y, a.ang + (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 1.1), 3, 22)
    }
    if (a.depth < 2 && sp > a.speed * 0.6 && rng() < dt * 0.55 && this.drops.length < 14) {
      this.drops.push({ x: a.x, y: a.y, ang: a.ang + (rng() - 0.5) * 0.7, speed: 50 + rng() * 40, born: t, r: 0.9 + rng() * 0.8 })
    }
  }

  /** Lay every strand and bead down as soft stamps that add up. */
  private paint(t: number): void {
    const { w, stamp } = this
    stamp.fill(0)
    const swell = 1 + 1.9 * smooth(3.4, 7.5, t)
    const lay = (x: number, y: number, rad: number, weight: number) => {
      const x0 = Math.max(0, Math.floor(x - rad))
      const x1 = Math.min(w - 1, Math.ceil(x + rad))
      const y0 = Math.max(0, Math.floor(y - rad))
      const y1 = Math.min(this.rows - 1, Math.ceil(y + rad))
      const inv = 1 / (rad * rad)
      for (let yy = y0; yy <= y1; yy++) {
        const dy = yy - y
        const row = yy * w
        for (let xx = x0; xx <= x1; xx++) {
          const dx = xx - x
          const q = 1 - (dx * dx + dy * dy) * inv
          if (q > 0) stamp[row + xx] += q * weight
        }
      }
    }
    for (const a of this.agents) {
      const n = a.pts.length
      for (let i = 0; i < n; i++) {
        const p = a.pts[i]
        const e = 0.45 + 0.55 * smooth(0, 1.1, t - p.born)
        // thin at the tip (young), swelling as it ages; the root of a tendril is its fattest part
        const root = 1 + 0.35 * (1 - i / Math.max(1, n))
        const wave = 1 + 0.16 * Math.sin(t * 5.2 - i * 0.42 + a.phase) * smooth(0.5, 2.5, t - p.born)
        const rad = Math.max(1.45, p.r * e * swell * root * wave)
        lay(p.x, p.y, rad, Math.max(0.5, ((1.35 * 3) / (4 * rad)) * 1.2))
      }
    }
    for (const d of this.drops) {
      const e = smooth(0, 0.25, t - d.born) * (1 - 0.5 * smooth(0.5, 0.9, t - d.born))
      const rad = Math.max(0.6, d.r * e * 1.4)
      lay(d.x, d.y, rad, 1.6)
    }
  }

  /** The front: black seeps into whatever is next to black, at the rate the appetite map allows. */
  private creep(dt: number, t: number): void {
    if (t < 2.2) return
    const { w, g, g2, stamp, appetite } = this
    const gate = smooth(2.4, 5.4, t) * (1 + Math.max(0, t - 6.5) * 0.8)
    const k = 7.5 * gate * dt
    if (k <= 0) return
    const f = this.sweep ? this.front(t) : 9
    for (let y = 1; y < this.rows - 1; y++) {
      const open = this.sweep ? Math.min(1, Math.max(0, (f - this.depthOf(y)) / 0.1)) : 1
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        const cur = g[i]
        const ap = appetite[i] * open
        if (cur >= 1 || ap <= 0) {
          g2[i] = cur
          continue
        }
        // the strongest black next door
        let m = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue
            const j = i + dy * w + dx
            const v = Math.max(g[j], Math.min(1, stamp[j]))
            if (v > m) m = v
          }
        g2[i] = m > 0.5 ? Math.min(1, cur + k * ap * (m - 0.38)) : cur
      }
    }
    this.g = g2
    this.g2 = g
  }

  private compose(dt: number, t: number): void {
    const { stamp, g, field, rev, appetite } = this
    const n = this.w * this.rows
    const go = t > 3.4
    for (let i = 0; i < n; i++) {
      let v = Math.max(g[i], stamp[i])
      const raw = v
      if (this.headW[i] > 0) v *= 1 - this.headW[i]
      field[i * 2] = v >= 1 ? 255 : (v * 255) | 0
      // once a place has been black for a while it gives way to the final image, at a pace of its own (the soft ring round the head follows the body, not the head)
      if (go && (raw > 0.82 || (this.headW[i] > 0 && t > 5.4)) && this.inside[i]) rev[i] = Math.min(1, rev[i] + (dt / (1.6 - 0.85 * smooth(6.2, 9, t))) * (0.55 + 0.45 * Math.min(1.4, appetite[i])))
      field[i * 2 + 1] = (rev[i] * 255) | 0
    }
  }

  private measure(): void {
    let n = 0
    let c = 0
    const { rev, inside } = this
    for (let i = 0; i < this.w * this.rows; i++)
      if (inside[i]) {
        n++
        if (rev[i] > 0.85) c++
      }
    this.covered = n ? c / n : 1
  }

  /** 0 until the end is called, then 0..1 over `len` seconds: the moment the last of the portrait gives way to the final image. */
  settle(len = 1.6): number {
    if (!this.finishAt) return 0
    const x = Math.min(1, Math.max(0, (this.t - this.finishAt) / len))
    return x * x * (3 - 2 * x)
  }
}