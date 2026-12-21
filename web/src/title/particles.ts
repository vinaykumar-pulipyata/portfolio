// Particles that form a picture. They gather from scattered positions into the shape (spring physics), shy away from the pointer
// while they wait, and blow apart, left to right, when told to. The shape is whatever `paint` draws: the loading screen's desk
// (boot/sceneStill.ts: a picture of the real desk view, as dots that are brighter where the picture is).

const COLOR = '#f1ede2' // the cream of the room's own UI
const MAX_PARTICLES = 7000
const LEVELS = 6 // a shaded picture's dots come in this many brightnesses
const SHADE_FLOOR = 0.16 // a shaded picture gets no dot where its strength (outline plus a little of the brightness) is below this
const SPRING = 34 // how hard a particle is pulled home
const DAMPING = 0.86 // the share of speed kept per frame at 60 fps
const REPEL_R = 70 // the pointer pushes particles within this many CSS px
const REPEL_PUSH = 2600 // and this hard
const GATHER_S = 0.7 // particles start gathering within this many seconds (they are staggered)
const WAVE_S = 0.7 // the break-up sweeps left to right over this long
const LIFE_S = 1.7 // and each particle fades out over this long
export const DISPERSE_MS = (WAVE_S + LIFE_S) * 1000

interface P {
  x: number
  y: number
  vx: number
  vy: number
  hx: number
  hy: number
  delay: number // when it starts gathering (s)
  wave: number // when it breaks away (s after the break-up starts)
  lv: number // how bright the dot is, 0 to 1 (1 for a plain shape)
  free: boolean
}

/** What a shape is told about the canvas it is drawn for. */
export interface PaintInfo {
  /** The canvas's size in the page's own pixels. */
  w: number
  h: number
  /** How much the page is scaled on screen. */
  scale: number
  /** The canvas's box on screen. */
  box: DOMRect
}

/** What a shape says about itself. */
export interface Shape {
  /** The gap between particles, in the page's own pixels (it grows if there would be more than `max`). */
  gap: number
  /** The shape is a picture: dots follow its outlines (bright where the picture changes sharply) and a little of its brightness, so dark things show too. Otherwise a dot is where the shape is drawn. */
  shaded?: boolean
  /** The most particles, if not the usual. */
  max?: number
}

/** Draws the shape onto `o` (already scaled, so it works in the page's own pixels; a plain shape in white) and says how it is to be made of particles. */
export type Paint = (o: CanvasRenderingContext2D, info: PaintInfo) => Shape

export function startParticles(canvas: HTMLCanvasElement, paint: Paint, reduced: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  let parts: P[] = []
  let ratio = 1
  let gap = 2.6 // CSS px between particles (set in build)
  let dot = 2 // the size of a dot
  let scale = 1 // how much the page is scaled on screen (the canvas works in the page's own pixels)
  let w = 0
  let h = 0
  let raf = 0
  let built = false
  let dispersing = false
  let disperseAt = 0
  let t0 = performance.now()
  let last = t0
  let minX = 0
  let maxX = 1
  let cx = 0
  let cy = 0
  const pointer = { x: -1e4, y: -1e4 }

  const build = () => {
    const cr = canvas.getBoundingClientRect()
    scale = canvas.clientWidth ? cr.width / canvas.clientWidth : 1
    ratio = Math.min(3, scale * (window.devicePixelRatio || 1))
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)

    // draw the shape off screen and read it back
    const off = document.createElement('canvas')
    off.width = canvas.width
    off.height = canvas.height
    const o = off.getContext('2d', { willReadFrequently: true })
    if (!o) return
    o.scale(ratio, ratio)
    const shape = paint(o, { w, h, scale, box: cr })
    const data = o.getImageData(0, 0, off.width, off.height).data
    const max = shape.max ?? MAX_PARTICLES
    const lumAt = (x: number, y: number) => {
      const xx = Math.min(off.width - 1, Math.max(0, Math.round(x)))
      const yy = Math.min(off.height - 1, Math.max(0, Math.round(y)))
      const i = (yy * off.width + xx) * 4
      return ((0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255) * (data[i + 3] / 255)
    }
    // how strongly a picture shows at a point: the outline (a Sobel gradient over a step) plus a little of the brightness
    const strength = (x: number, y: number, d: number) => {
      const gx = lumAt(x + d, y - d) + 2 * lumAt(x + d, y) + lumAt(x + d, y + d) - lumAt(x - d, y - d) - 2 * lumAt(x - d, y) - lumAt(x - d, y + d)
      const gy = lumAt(x - d, y + d) + 2 * lumAt(x, y + d) + lumAt(x + d, y + d) - lumAt(x - d, y - d) - 2 * lumAt(x, y - d) - lumAt(x + d, y - d)
      const edge = Math.min(1, (Math.hypot(gx, gy) / 4) * 3.2)
      return Math.min(1, edge + lumAt(x, y) * 0.3)
    }

    let step = Math.max(1, Math.round(shape.gap * ratio))
    let homes: [number, number, number][] = []
    for (let tries = 0; tries < 14; tries++) {
      homes = []
      for (let y = 0; y < off.height; y += step)
        for (let x = 0; x < off.width; x += step) {
          const i = (y * off.width + x) * 4
          if (!shape.shaded) {
            if (data[i + 3] > 128) homes.push([x / ratio, y / ratio, 1])
            continue
          }
          const k = strength(x, y, step)
          if (k <= SHADE_FLOOR) continue
          homes.push([x / ratio, y / ratio, Math.max(0.25, Math.ceil(k * LEVELS) / LEVELS)])
        }
      if (homes.length <= max) break
      step = Math.ceil(step * 1.15)
    }
    gap = step / ratio
    dot = gap * (shape.shaded ? 0.62 : 0.78)
    if (shape.shaded) homes.sort((a, b) => a[2] - b[2]) // dots of one brightness are drawn together

    minX = Infinity
    maxX = -Infinity
    let sy = 0
    for (const [x, y] of homes) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      sy += y
    }
    cx = (minX + maxX) / 2
    cy = homes.length ? sy / homes.length : 0

    const first = !built
    parts = homes.map(([hx, hy, lv]) => {
      const a = Math.random() * Math.PI * 2
      const r = 90 + Math.random() * 420
      return {
        hx,
        hy,
        x: first && !reduced ? hx + Math.cos(a) * r : hx,
        y: first && !reduced ? hy + Math.sin(a) * r : hy,
        vx: 0,
        vy: 0,
        delay: first && !reduced ? Math.random() * GATHER_S : 0,
        wave: ((hx - minX) / Math.max(1, maxX - minX)) * WAVE_S + Math.random() * 0.12,
        free: false,
        lv,
      }
    })
    built = true
    t0 = performance.now()
    if (reduced) draw(1)
  }

  const draw = (alpha: number) => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = COLOR
    for (const p of parts) {
      ctx.globalAlpha = alpha * p.lv
      ctx.fillRect(p.x, p.y, dot, dot)
    }
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    const age = (now - t0) / 1000
    const since = dispersing ? (now - disperseAt) / 1000 : 0
    if (dispersing && since > WAVE_S + LIFE_S + 0.1) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      cancelAnimationFrame(raf)
      return
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = COLOR
    const keep = Math.pow(DAMPING, dt * 60)
    let lastAlpha = -1
    for (const p of parts) {
      let alpha = 1
      if (dispersing) {
        if (!p.free && since >= p.wave) {
          p.free = true
          const dx = p.hx - cx + (Math.random() - 0.5) * 60
          const dy = p.hy - cy + (Math.random() - 0.5) * 60
          const len = Math.hypot(dx, dy) || 1
          const speed = 260 + Math.random() * 980
          const swirl = (Math.random() - 0.5) * 560 // and a sideways push, so the cloud turns as it spreads
          p.vx = (dx / len) * speed - (dy / len) * swirl + 120 // drifting to the right, as if blown
          p.vy = (dy / len) * speed + (dx / len) * swirl - 110 // and up
        }
        if (p.free) {
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.vx *= Math.pow(0.984, dt * 60)
          p.vy = p.vy * Math.pow(0.984, dt * 60) - 60 * dt
          alpha = Math.max(0, 1 - (since - p.wave) / LIFE_S)
        }
      } else {
        if (age < p.delay) continue
        alpha = Math.min(1, (age - p.delay) * 4)
        let ax = (p.hx - p.x) * SPRING
        let ay = (p.hy - p.y) * SPRING
        const dx = p.x - pointer.x
        const dy = p.y - pointer.y
        const d2 = dx * dx + dy * dy
        if (d2 < REPEL_R * REPEL_R && d2 > 0.01) {
          const d = Math.sqrt(d2)
          const push = (1 - d / REPEL_R) * REPEL_PUSH
          // pushed away and shaken, so the name breaks up into a loose cloud around the pointer rather than a tidy ring
          ax += (dx / d) * push + (Math.random() - 0.5) * push * 0.9
          ay += (dy / d) * push + (Math.random() - 0.5) * push * 0.9
        }
        p.vx = (p.vx + ax * dt) * keep
        p.vy = (p.vy + ay * dt) * keep
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
      alpha *= p.lv
      if (alpha !== lastAlpha) {
        ctx.globalAlpha = alpha
        lastAlpha = alpha
      }
      if (alpha > 0) ctx.fillRect(p.x, p.y, dot, dot)
    }
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    pointer.x = (e.clientX - r.left) / scale
    pointer.y = (e.clientY - r.top) / scale
  }

  const ro = new ResizeObserver(build)
  ro.observe(canvas)
  if (!reduced) {
    window.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(frame)
  }

  return {
    /** Break the shape apart (with reduced motion: just fade it). */
    disperse() {
      if (dispersing) return
      dispersing = true
      disperseAt = performance.now()
      if (reduced) {
        canvas.style.transition = 'opacity 0.4s ease'
        canvas.style.opacity = '0'
      }
    },
    stop() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
    },
  }
}
