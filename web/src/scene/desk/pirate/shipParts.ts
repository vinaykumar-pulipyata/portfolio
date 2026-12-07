// A 17th-century pirate galleon, built from geometry only (no canvas, so it can be checked outside a browser).
// Local frame: the bow points to +x, the stern is at -x, y is up and the waterline is y = 0, z is the beam.
// The ship is about 3.6 long and 0.85 wide; the main mast is 2.6 above the deck.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const SHIP = { L: 3.6, beam: 0.85, draft: 0.42 }

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** A small deterministic random, so the ship is the same every time. */
function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------------------------
// The hull lines. u runs from the stern (0) to the bow (1); v from the keel (0) up to the sheer, the top edge (1).
// ---------------------------------------------------------------------------------------------

/** Half the beam at station u: pointed at the bow, full amidships, narrow (but not closed) at the stern. */
export function halfBeam(u: number): number {
  const mid = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.78)), 0.8)
  const stern = 0.4 * Math.pow(1 - u, 2.2)
  return (SHIP.beam / 2) * Math.min(1, mid * 0.95 + stern)
}
/** The keel line: deepest amidships, rising toward the bow and the stern. */
export function keelY(u: number): number {
  return -SHIP.draft * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * clamp(u * 0.96 + 0.02)), 0.6))
}
/** The sheer line (the top of the bulwarks): low amidships, raised at the stern and a little at the bow. */
export function sheerY(u: number): number {
  const stern = 0.38 * Math.pow(Math.max(0, 0.3 - u) / 0.3, 1.5)
  const bow = 0.14 * Math.pow(Math.max(0, u - 0.78) / 0.22, 1.6)
  return 0.34 + stern + bow
}
/** The deck's height: the main deck, a raised quarterdeck aft and a forecastle forward. */
export function deckY(u: number): number {
  if (u < 0.27) return 0.42
  if (u > 0.8) return 0.28
  return 0.18
}
const profile = (v: number) => Math.pow(Math.sin((Math.PI / 2) * Math.min(1, v * 1.7)), 0.85) * (1 - 0.12 * Math.max(0, v - 0.7) / 0.3)

/** A point on the hull's outer skin. */
export function hullPoint(u: number, v: number, side: 1 | -1): [number, number, number] {
  const k = keelY(u)
  const s = sheerY(u)
  return [-SHIP.L / 2 + u * SHIP.L, k + (s - k) * Math.pow(v, 1.1), side * halfBeam(u) * profile(v)]
}
/** Half the width of the hull at station u and height y (where the skin is). */
export function widthAt(u: number, y: number): number {
  const k = keelY(u)
  const s = sheerY(u)
  const v = Math.pow(clamp((y - k) / (s - k)), 1 / 1.1)
  return halfBeam(u) * profile(v)
}
export const xAt = (u: number) => -SHIP.L / 2 + u * SHIP.L

// ---------------------------------------------------------------------------------------------
// Collecting parts: every piece is built where it belongs, then merged per material into a few meshes.
// ---------------------------------------------------------------------------------------------

export type PartKey = 'hull' | 'deck' | 'wood' | 'oak' | 'brass' | 'iron' | 'rope' | 'glass'

class Parts {
  private groups = new Map<PartKey, THREE.BufferGeometry[]>()
  add(key: PartKey, geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    if (matrix) geometry.applyMatrix4(matrix)
    const list = this.groups.get(key) ?? []
    list.push(geometry)
    this.groups.set(key, list)
  }
  build(): Partial<Record<PartKey, THREE.BufferGeometry>> {
    const out: Partial<Record<PartKey, THREE.BufferGeometry>> = {}
    for (const [key, list] of this.groups) {
      const merged = mergeGeometries(list, false)
      if (merged) out[key] = merged
      list.forEach((g) => g.dispose())
    }
    return out
  }
}

const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler()
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => M.clone().compose(V3(x, y, z), Q.clone().setFromEuler(E.clone().set(rx, ry, rz)), V3(s, s, s))

/** A cylinder-like piece between two points (a rope, a spar). */
function between(a: THREE.Vector3, b: THREE.Vector3, rA: number, rB: number, radial = 6): { geo: THREE.BufferGeometry; matrix: THREE.Matrix4 } {
  const len = a.distanceTo(b)
  const geo = new THREE.CylinderGeometry(rB, rA, len, radial, 1)
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize())
  return { geo, matrix: new THREE.Matrix4().compose(mid, q, V3(1, 1, 1)) }
}

/** A smooth rope through points (with a little sag if asked). */
function tube(points: THREE.Vector3[], radius: number, radial = 5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5)
  return new THREE.TubeGeometry(curve, Math.max(6, points.length * 8), radius, radial, false)
}

/** A rope that hangs a little between two points. */
function sagging(a: THREE.Vector3, b: THREE.Vector3, sag: number, radius: number): THREE.BufferGeometry {
  const mid = a.clone().add(b).multiplyScalar(0.5)
  mid.y -= sag
  return tube([a, mid, b], radius, 5)
}

// ---------------------------------------------------------------------------------------------
// The hull
// ---------------------------------------------------------------------------------------------

function hullGeometry(): THREE.BufferGeometry {
  const U = 96
  const V = 16
  const pos: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (const side of [1, -1] as const) {
    const base = pos.length / 3
    for (let i = 0; i <= U; i++) {
      for (let j = 0; j <= V; j++) {
        const u = i / U
        const v = j / V
        const p = hullPoint(u, v, side)
        pos.push(...p)
        uv.push(u * 5, v * 4)
        const dark = 0.42 + 0.58 * smooth(-0.14, 0.05, p[1]) // blackened below the waterline
        col.push(dark, dark, dark)
      }
    }
    for (let i = 0; i < U; i++) {
      for (let j = 0; j < V; j++) {
        const a = base + i * (V + 1) + j
        const b = base + (i + 1) * (V + 1) + j
        const c = b + 1
        const d = a + 1
        if (side === 1) idx.push(a, b, c, a, c, d)
        else idx.push(a, c, b, a, d, c)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** The flat stern, closing the hull: a plate from the keel to the sheer, with a slight lean. */
function transomGeometry(): THREE.BufferGeometry {
  const V = 14
  const pos: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= V; j++) {
    const v = j / V
    const [x, y, z] = hullPoint(0, v, 1)
    for (const s of [1, -1]) {
      pos.push(x - 0.02 * v, y, s * z) // leans back a little as it rises
      uv.push(s > 0 ? 0.5 + z * 1.4 : 0.5 - z * 1.4, v)
      col.push(0.86, 0.86, 0.86)
    }
  }
  for (let j = 0; j < V; j++) {
    const a = j * 2
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // make sure it faces aft: flip the winding if the normals point forward
  const n = g.getAttribute('normal')
  if (n.getX(0) > 0) {
    const index = g.getIndex()!
    for (let k = 0; k < index.count; k += 3) {
      const t = index.getX(k + 1)
      index.setX(k + 1, index.getX(k + 2))
      index.setX(k + 2, t)
    }
    g.computeVertexNormals()
  }
  return g
}

/** A flat deck at height y between stations u0 and u1, following the hull's width. */
function deckPatch(u0: number, u1: number, y: number): THREE.BufferGeometry {
  const C = 26
  const R = 8
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= C; i++) {
    const u = u0 + ((u1 - u0) * i) / C
    const w = widthAt(u, y) * 0.985
    for (let j = 0; j <= R; j++) {
      const z = -w + (2 * w * j) / R
      pos.push(xAt(u), y, z)
      uv.push(xAt(u) * 1.6, z * 2.6)
    }
  }
  for (let i = 0; i < C; i++) {
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j
      const b = a + 1
      const c = (i + 1) * (R + 1) + j + 1
      const d = (i + 1) * (R + 1) + j
      idx.push(a, b, c, a, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A piece of rail that follows the hull along `v` (a wale), as a thin rope-like beam. */
function wale(v: number, side: 1 | -1, u0: number, u1: number, radius: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 28; i++) {
    const u = u0 + ((u1 - u0) * i) / 28
    const [x, y, z] = hullPoint(u, v, side)
    pts.push(V3(x, y, z + side * radius * 0.6))
  }
  return tube(pts, radius, 6)
}

// ---------------------------------------------------------------------------------------------
// Sails and the flag are not merged: they are returned as specs, and the component builds and animates them.
// ---------------------------------------------------------------------------------------------

export interface SailSpec {
  x: number // where the mast stands
  yardY: number // the yard (the sail's top edge)
  width: number // across the top
  height: number
  billow: number // how far the middle bulges forward
  phase: number
}
export interface FlagSpec {
  x: number
  y: number
  length: number
  height: number
}

const SAIL_C = 14
const SAIL_R = 12

/** Write a sail's vertex positions: top edge straight along the yard, a wider and gently curved foot, bulging forward, the foot swaying a little. */
export function fillSail(s: SailSpec, time: number, pos: Float32Array) {
  const r = rng(Math.floor(s.phase * 977) + 11)
  const jitter = Array.from({ length: SAIL_C + 1 }, () => (r() - 0.5) * 0.012)
  for (let i = 0; i <= SAIL_C; i++) {
    for (let j = 0; j <= SAIL_R; j++) {
      const a = i / SAIL_C - 0.5 // across, -0.5 .. 0.5
      const t = j / SAIL_R // down, 0 at the yard
      const width = s.width * (1 + 0.14 * t) // wider at the foot
      const foot = -0.07 * s.height * (1 - Math.pow(2 * a, 2)) * smooth(0.8, 1, t) // the foot curves up in the middle
      const y = s.yardY - t * s.height + foot + (t > 0.95 ? jitter[i] : 0)
      const bulge = s.billow * Math.sin(Math.PI * (a + 0.5)) * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (0.4 + 0.6 * Math.sin(Math.PI * t * 0.9 + 0.2))
      const sway = 0.012 * Math.sin(time * 0.9 + s.phase + t * 2.4 + a * 3) * t // the foot moves a little, the top is fixed
      const k = (i * (SAIL_R + 1) + j) * 3
      pos[k] = s.x + 0.07 + bulge + sway
      pos[k + 1] = y
      pos[k + 2] = a * width
    }
  }
}

/** A sail's grid. */
export function sailGeometry(s: SailSpec, time = 0): THREE.BufferGeometry {
  const pos = new Float32Array((SAIL_C + 1) * (SAIL_R + 1) * 3)
  const uv = new Float32Array((SAIL_C + 1) * (SAIL_R + 1) * 2)
  const idx: number[] = []
  fillSail(s, time, pos)
  for (let i = 0; i <= SAIL_C; i++) {
    for (let j = 0; j <= SAIL_R; j++) {
      const m = (i * (SAIL_R + 1) + j) * 2
      uv[m] = i / SAIL_C
      uv[m + 1] = 1 - j / SAIL_R
    }
  }
  for (let i = 0; i < SAIL_C; i++) {
    for (let j = 0; j < SAIL_R; j++) {
      const a = i * (SAIL_R + 1) + j
      const b = a + 1
      const c = (i + 1) * (SAIL_R + 1) + j + 1
      const d = (i + 1) * (SAIL_R + 1) + j
      idx.push(a, d, c, a, c, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const FLAG_C = 14
const FLAG_R = 8

/** Write the flag's vertex positions: fixed at the staff, rippling toward the bow. */
export function fillFlag(f: FlagSpec, time: number, pos: Float32Array) {
  for (let i = 0; i <= FLAG_C; i++) {
    for (let j = 0; j <= FLAG_R; j++) {
      const s = i / FLAG_C
      const t = j / FLAG_R
      const wave = 0.05 * s * Math.sin(5 * s - time * 3.2 + t * 1.5) + 0.02 * s * Math.sin(9 * s - time * 4.6)
      const k = (i * (FLAG_R + 1) + j) * 3
      pos[k] = f.x + 0.012 + s * f.length * (1 - 0.04 * s)
      pos[k + 1] = f.y + (0.5 - t) * f.height - 0.02 * s * s
      pos[k + 2] = wave
    }
  }
}

export function flagGeometry(f: FlagSpec, time = 0): THREE.BufferGeometry {
  const pos = new Float32Array((FLAG_C + 1) * (FLAG_R + 1) * 3)
  const uv = new Float32Array((FLAG_C + 1) * (FLAG_R + 1) * 2)
  const idx: number[] = []
  fillFlag(f, time, pos)
  for (let i = 0; i <= FLAG_C; i++) {
    for (let j = 0; j <= FLAG_R; j++) {
      const m = (i * (FLAG_R + 1) + j) * 2
      uv[m] = i / FLAG_C
      uv[m + 1] = 1 - j / FLAG_R
    }
  }
  for (let i = 0; i < FLAG_C; i++) {
    for (let j = 0; j < FLAG_R; j++) {
      const a = i * (FLAG_R + 1) + j
      const b = a + 1
      const c = (i + 1) * (FLAG_R + 1) + j + 1
      const d = (i + 1) * (FLAG_R + 1) + j
      idx.push(a, d, c, a, c, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// ---------------------------------------------------------------------------------------------
// The whole ship
// ---------------------------------------------------------------------------------------------

export interface Ship {
  parts: Partial<Record<PartKey, THREE.BufferGeometry>>
  sails: SailSpec[]
  flag: FlagSpec
  /** Where the lanterns hang, for the glow. */
  lanterns: THREE.Vector3[]
}

const MAST = [
  { name: 'fore', u: 0.74, height: 2.2, r: 0.04 },
  { name: 'main', u: 0.5, height: 2.6, r: 0.05 },
  { name: 'mizzen', u: 0.24, height: 1.7, r: 0.036 },
] as const

export function buildShip(): Ship {
  const parts = new Parts()

  // ---- hull, transom, deck, the steps up to the raised decks ----
  parts.add('hull', hullGeometry())
  parts.add('hull', transomGeometry())
  parts.add('deck', deckPatch(0.27, 0.8, 0.18))
  parts.add('deck', deckPatch(0.001, 0.27, 0.42))
  parts.add('deck', deckPatch(0.8, 0.999, 0.28))
  for (const [u, y0, y1] of [[0.27, 0.18, 0.42], [0.8, 0.18, 0.28]] as const) {
    const w = widthAt(u, (y0 + y1) / 2) * 0.985
    parts.add('deck', new THREE.BoxGeometry(0.02, y1 - y0, 2 * w, 1, 1, 6), at(xAt(u), (y0 + y1) / 2, 0))
  }
  // a short stair up to the quarterdeck, on the port side
  for (let s = 0; s < 4; s++) {
    parts.add('oak', new THREE.BoxGeometry(0.07, 0.06 * (s + 1), 0.15), at(xAt(0.27) + 0.07 + (3 - s) * 0.06, 0.18 + 0.03 * (s + 1), 0.22))
  }

  // ---- the wales (heavy planks along the side), the sheer rail, rivets, ports ----
  for (const side of [1, -1] as const) {
    parts.add('wood', wale(0.5, side, 0.06, 0.97, 0.02))
    parts.add('wood', wale(0.8, side, 0.04, 0.97, 0.016))
    // rail along the sheer
    const rail: THREE.Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      const [x, y, z] = hullPoint(u, 1, side)
      rail.push(V3(x, y + 0.012, z))
    }
    parts.add('wood', tube(rail, 0.018, 6))
    // brass rivets along the lower wale
    for (let u = 0.1; u < 0.95; u += 0.035) {
      const [x, y, z] = hullPoint(u, 0.5, side)
      parts.add('brass', new THREE.SphereGeometry(0.0085, 6, 4), at(x, y, z + side * 0.026))
    }
    // gun ports, with a lid propped open on a rope
    for (const u of [0.37, 0.46, 0.55, 0.64]) {
      const [x, y, z] = hullPoint(u, 0.8, side)
      parts.add('iron', new THREE.BoxGeometry(0.1, 0.075, 0.03), at(x, y, z + side * 0.005))
      parts.add('brass', new THREE.BoxGeometry(0.115, 0.012, 0.034), at(x, y + 0.045, z + side * 0.006))
      parts.add('wood', new THREE.BoxGeometry(0.1, 0.012, 0.05), at(x, y + 0.058, z + side * 0.03, side * 0.5))
      // the gun behind it: a barrel resting on a carriage, its muzzle just out of the port
      parts.add('iron', new THREE.CylinderGeometry(0.02, 0.03, 0.22, 10), at(x, 0.235, side * (z * side - 0.095), (Math.PI / 2) * side, 0, 0))
      parts.add('oak', new THREE.BoxGeometry(0.09, 0.04, 0.12), at(x, 0.2, side * (z * side - 0.15)))
      for (const wz of [-0.05, 0.05]) parts.add('wood', new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10), at(x + wz, 0.196, side * (z * side - 0.13), 0, 0, Math.PI / 2))
    }
    // portholes on the quarterdeck side
    for (const u of [0.08, 0.17]) {
      const [x, y, z] = hullPoint(u, 0.62, side)
      parts.add('brass', new THREE.TorusGeometry(0.033, 0.009, 8, 16), at(x, y, z + side * 0.006))
      parts.add('glass', new THREE.CircleGeometry(0.028, 14), at(x, y, z + side * 0.008, 0, side > 0 ? 0 : Math.PI, 0))
    }
    // chain plates where the shrouds come down, and a few posts on the raised decks
    for (const u of [0.04, 0.12, 0.2, 0.28]) {
      const [x, y, z] = hullPoint(u, 1, side)
      parts.add('wood', new THREE.CylinderGeometry(0.014, 0.014, 0.1, 6), at(x, y + 0.04, z * 0.98))
    }
    for (const u of [0.83, 0.88, 0.93]) {
      const [x, y, z] = hullPoint(u, 1, side)
      parts.add('wood', new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), at(x, y + 0.04, z * 0.98))
    }
  }

  // ---- the stern: windows in two rows, a row of carved brackets, a gallery rail, lanterns ----
  const lanterns: THREE.Vector3[] = []
  const sternX = xAt(0) - 0.03
  for (const [row, y] of [[0, 0.55], [1, 0.36]] as const) {
    for (const z of [-0.2, 0, 0.2]) {
      parts.add('brass', new THREE.BoxGeometry(0.02, 0.1, 0.13), at(sternX - 0.002, y, z))
      parts.add('glass', new THREE.PlaneGeometry(0.1, 0.075), at(sternX - 0.014, y, z, 0, -Math.PI / 2, 0))
      parts.add('brass', new THREE.BoxGeometry(0.014, 0.012, 0.15), at(sternX - 0.006, y + 0.058, z))
      if (row === 0) parts.add('brass', new THREE.BoxGeometry(0.01, 0.1, 0.012), at(sternX - 0.016, y, z))
    }
  }
  for (let i = -5; i <= 5; i++) {
    parts.add('brass', new THREE.SphereGeometry(0.014, 8, 6), at(sternX - 0.012, 0.7, i * 0.075))
    if (i % 2 === 0) parts.add('wood', new THREE.BoxGeometry(0.03, 0.06, 0.02), at(sternX - 0.015, 0.2, i * 0.07))
  }
  parts.add('wood', new THREE.BoxGeometry(0.05, 0.02, widthAt(0.02, 0.6) * 2 + 0.02), at(sternX - 0.02, 0.74, 0))
  for (const z of [-0.3, 0.3]) {
    const p = V3(sternX - 0.08, 0.82, z)
    lanterns.push(p)
    parts.add('brass', new THREE.CylinderGeometry(0.03, 0.04, 0.012, 10), at(p.x, p.y - 0.06, p.z))
    parts.add('brass', new THREE.CylinderGeometry(0.012, 0.035, 0.03, 10), at(p.x, p.y + 0.062, p.z))
    parts.add('brass', new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6), at(p.x, p.y + 0.1, p.z))
    for (const [dx, dz] of [[0.025, 0.025], [-0.025, 0.025], [0.025, -0.025], [-0.025, -0.025]]) parts.add('brass', new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), at(p.x + dx, p.y, p.z + dz))
  }

  // ---- the bow: a bowsprit, a figurehead, an anchor on its chain, a cathead ----
  const bowsprit = between(V3(1.45, 0.36, 0), V3(2.38, 0.74, 0), 0.032, 0.014, 8)
  parts.add('wood', bowsprit.geo, bowsprit.matrix)
  parts.add('wood', new THREE.SphereGeometry(0.02, 8, 6), at(2.38, 0.74, 0))
  parts.add('brass', new THREE.SphereGeometry(0.045, 10, 8), at(1.86, 0.2, 0)) // the figurehead's head ...
  parts.add('wood', new THREE.ConeGeometry(0.05, 0.14, 8), at(1.83, 0.12, 0, 0, 0, Math.PI * 0.62)) // ... and shoulders
  for (const s of [-1, 1]) {
    // anchor (shank, stock, arms, ring) hanging at the starboard bow, with a short chain
    if (s < 0) continue
    const ax = 1.5
    const ay = 0.17
    const az = widthAt(0.86, 0.17) + 0.045
    parts.add('iron', new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), at(ax, ay, az))
    parts.add('iron', new THREE.CylinderGeometry(0.007, 0.007, 0.1, 6), at(ax, ay + 0.06, az, Math.PI / 2, 0, 0))
    parts.add('iron', new THREE.TorusGeometry(0.05, 0.008, 6, 14, Math.PI), at(ax, ay - 0.07, az, 0, 0, Math.PI))
    parts.add('iron', new THREE.TorusGeometry(0.016, 0.004, 6, 10), at(ax, ay + 0.092, az))
    for (let l = 0; l < 6; l++) parts.add('iron', new THREE.TorusGeometry(0.011, 0.003, 5, 8), at(ax, ay + 0.11 + l * 0.02, az, l % 2 ? Math.PI / 2 : 0, 0, 0))
  }

  // ---- masts, yards, tops and the crow's nest ----
  const sails: SailSpec[] = []
  const stays: { top: THREE.Vector3; name: string }[] = []
  let flagTop = V3(0, 0, 0)
  MAST.forEach((m, mi) => {
    const x = xAt(m.u)
    const base = deckY(m.u)
    const top = base + m.height
    const mast = between(V3(x, base - 0.1, 0), V3(x, top, 0), m.r, m.r * 0.5, 10)
    parts.add('wood', mast.geo, mast.matrix)
    parts.add('wood', new THREE.SphereGeometry(m.r * 0.7, 8, 6), at(x, top + 0.01, 0))
    parts.add('iron', new THREE.TorusGeometry(m.r * 1.2, 0.006, 5, 14), at(x, base + 0.06, 0, Math.PI / 2, 0, 0))
    parts.add('iron', new THREE.TorusGeometry(m.r * 1.0, 0.006, 5, 14), at(x, base + m.height * 0.55, 0, Math.PI / 2, 0, 0)) // iron bands
    // bitts and a pinrail round the foot
    parts.add('wood', new THREE.BoxGeometry(0.05, 0.1, 0.14), at(x - m.r - 0.05, base + 0.05, 0))
    parts.add('wood', new THREE.BoxGeometry(0.05, 0.1, 0.14), at(x + m.r + 0.05, base + 0.05, 0))
    // yards and the sails that hang from them
    const yards = m.name === 'mizzen' ? [0.62] : [0.36, 0.7]
    yards.forEach((f, yi) => {
      const y = base + m.height * f
      const w = (m.name === 'main' ? 1.05 : m.name === 'fore' ? 0.92 : 0.78) * (yi === 1 ? 0.78 : 1)
      const hgt = (m.name === 'main' ? 0.92 : m.name === 'fore' ? 0.78 : 0.62) * (yi === 1 ? 0.78 : 1)
      const yard = between(V3(x + 0.025, y, -w / 2 - 0.1), V3(x + 0.025, y, w / 2 + 0.1), 0.012, 0.012, 6)
      parts.add('wood', yard.geo, yard.matrix)
      parts.add('wood', new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6), at(x + 0.025, y, 0, Math.PI / 2, 0, 0))
      for (const z of [-1, 1]) parts.add('wood', new THREE.SphereGeometry(0.013, 6, 5), at(x + 0.025, y, z * (w / 2 + 0.1)))
      sails.push({ x, yardY: y - 0.012, width: w, height: hgt, billow: 0.13 + 0.03 * mi + 0.015 * yi, phase: mi * 1.7 + yi * 0.9 })
      // the sheets from the sail's lower corners down to the deck, and braces from the yard ends back toward the stern
      for (const z of [-1, 1]) {
        const corner = V3(x + 0.1, y - hgt * 0.96, z * (w * 0.57))
        const foot = V3(x - 0.14, base + 0.04, z * (widthAt(m.u, base + 0.1) * 0.8))
        parts.add('rope', sagging(corner, foot, 0.025, 0.0055))
        const brace = V3(x - 0.7, base + 0.1, z * (widthAt(Math.max(0.05, m.u - 0.18), base + 0.1) * 0.85))
        parts.add('rope', sagging(V3(x + 0.025, y, z * (w / 2 + 0.1)), brace, 0.03, 0.0045))
      }
    })
    // the top (a small platform where the shrouds end); the main mast has a crow's nest
    if (m.name === 'main') {
      const ny = base + m.height * 0.82
      parts.add('wood', new THREE.CylinderGeometry(0.14, 0.14, 0.012, 14), at(x, ny - 0.07, 0))
      parts.add('wood', new THREE.TorusGeometry(0.14, 0.01, 6, 20), at(x, ny + 0.02, 0, Math.PI / 2, 0, 0))
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        parts.add('wood', new THREE.CylinderGeometry(0.006, 0.006, 0.09, 4), at(x + Math.cos(a) * 0.14, ny - 0.015, Math.sin(a) * 0.14))
      }
      flagTop = V3(x, top, 0)
    } else {
      const ty = base + m.height * 0.72
      parts.add('wood', new THREE.BoxGeometry(0.12, 0.012, 0.2), at(x, ty, 0))
    }
    stays.push({ top: V3(x, top - 0.04, 0), name: m.name })

    // shrouds: ropes from the top down to the rail on each side, with the ratlines between them
    for (const side of [1, -1] as const) {
      const topY = base + m.height * (m.name === 'main' ? 0.82 : 0.72)
      const shroudBase: THREE.Vector3[] = []
      for (const du of [-0.04, 0.0, 0.04]) {
        const u = m.u + du
        const [bx, by, bz] = hullPoint(u, 1, side)
        shroudBase.push(V3(bx, by + 0.05, bz * 0.97))
        parts.add('rope', sagging(V3(x - 0.02 + du * 1.5, topY, side * 0.07), V3(bx, by + 0.05, bz * 0.97), 0.0, 0.0055))
      }
      const nRung = Math.floor((topY - base) / 0.1) - 1
      for (let r = 1; r <= nRung; r++) {
        const f = r / (nRung + 1)
        const a = V3(shroudBase[0].x + (x - 0.02 - 0.06 - shroudBase[0].x) * f, shroudBase[0].y + (topY - shroudBase[0].y) * f, shroudBase[0].z + (side * 0.07 - shroudBase[0].z) * f)
        const b2 = V3(shroudBase[2].x + (x - 0.02 + 0.06 - shroudBase[2].x) * f, shroudBase[2].y + (topY - shroudBase[2].y) * f, shroudBase[2].z + (side * 0.07 - shroudBase[2].z) * f)
        const seg = between(a, b2, 0.0035, 0.0035, 4)
        parts.add('rope', seg.geo, seg.matrix)
      }
    }
  })

  // ---- stays between the masts and from the foremast to the bowsprit ----
  const byName = Object.fromEntries(stays.map((s) => [s.name, s.top]))
  parts.add('rope', sagging(byName.main, byName.fore, 0.07, 0.006))
  parts.add('rope', sagging(byName.main, byName.mizzen, 0.06, 0.006))
  parts.add('rope', sagging(byName.fore, V3(2.36, 0.72, 0), 0.08, 0.006))
  parts.add('rope', sagging(byName.fore, V3(1.1, 0.34, 0), 0.05, 0.005))
  parts.add('rope', tube([V3(xAt(0.74), 0.28 + 1.5, 0), V3(2.0, 0.6, 0.05), V3(2.36, 0.72, 0)], 0.004, 4)) // a jib stay
  // a pulley block at each yard-arm and one on the main mast
  for (const x of [xAt(0.5), xAt(0.74)]) parts.add('brass', new THREE.CylinderGeometry(0.014, 0.014, 0.012, 8), at(x + 0.04, deckY(0.5) + 2.0, 0.04, Math.PI / 2, 0, 0))

  // ---- the deck: a wheel, hatches, barrels, crates, coils of rope ----
  const wx = xAt(0.14)
  parts.add('wood', new THREE.BoxGeometry(0.1, 0.1, 0.1), at(wx, 0.47, 0)) // the pedestal
  parts.add('wood', new THREE.TorusGeometry(0.1, 0.013, 8, 24), at(wx + 0.02, 0.64, 0, 0, Math.PI / 2, 0))
  parts.add('brass', new THREE.CylinderGeometry(0.022, 0.022, 0.04, 10), at(wx + 0.02, 0.64, 0, 0, 0, Math.PI / 2))
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2
    parts.add('wood', new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), at(wx + 0.02, 0.64 + Math.sin(a) * 0.05, Math.cos(a) * 0.05, a - Math.PI / 2, 0, 0))
    parts.add('wood', new THREE.SphereGeometry(0.012, 6, 4), at(wx + 0.02, 0.64 + Math.sin(a) * 0.115, Math.cos(a) * 0.115))
  }
  // hatch covers with gratings
  for (const [hx, hz] of [[xAt(0.62), 0], [xAt(0.36), 0.0]] as const) {
    parts.add('oak', new THREE.BoxGeometry(0.2, 0.03, 0.22), at(hx, 0.195, hz))
    for (let g = -2; g <= 2; g++) parts.add('wood', new THREE.BoxGeometry(0.2, 0.012, 0.012), at(hx, 0.216, g * 0.04))
    for (let g = -2; g <= 2; g++) parts.add('wood', new THREE.BoxGeometry(0.012, 0.012, 0.22), at(hx + g * 0.04, 0.216, 0))
    parts.add('brass', new THREE.TorusGeometry(0.016, 0.004, 5, 10), at(hx + 0.07, 0.218, 0.04, Math.PI / 2, 0, 0))
  }
  // barrels (with iron hoops): a barrel is a lathe of a barrel's profile
  const barrel = new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.052, 0.03], [0.057, 0.065], [0.052, 0.1], [0.04, 0.13], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), 14)
  for (const [bx, bz] of [[xAt(0.6) + 0.12, 0.2], [xAt(0.6) + 0.18, 0.12], [xAt(0.78) + 0.04, -0.16]] as const) {
    parts.add('oak', barrel.clone(), at(bx, 0.18, bz))
    for (const hy of [0.025, 0.105]) parts.add('iron', new THREE.TorusGeometry(0.048 + (hy < 0.06 ? 0.002 : 0.002), 0.004, 5, 14), at(bx, 0.18 + hy, bz, Math.PI / 2, 0, 0))
    parts.add('oak', new THREE.CircleGeometry(0.04, 12), at(bx, 0.31, bz, -Math.PI / 2, 0, 0))
  }
  // crates
  for (const [cx, cz, s, ry] of [[xAt(0.4) - 0.1, -0.2, 0.1, 0.3], [xAt(0.4) - 0.1, -0.2, 0.07, 0.9], [xAt(0.32), 0.19, 0.09, -0.2]] as const) {
    const y = s === 0.07 ? 0.18 + 0.05 + 0.035 : 0.18 + s / 2
    parts.add('oak', new THREE.BoxGeometry(s, s, s), at(cx, y, cz, 0, ry, 0))
    for (const k of [-1, 1]) {
      parts.add('wood', new THREE.BoxGeometry(s + 0.006, 0.012, s + 0.006), at(cx, y + k * s * 0.36, cz, 0, ry, 0))
    }
  }
  // coils of rope
  for (const [rx, rz] of [[xAt(0.86), 0.12], [xAt(0.2), -0.28]] as const) {
    const y = rx > 0 ? 0.28 : 0.42
    for (let c = 0; c < 3; c++) parts.add('rope', new THREE.TorusGeometry(0.05 - c * 0.006, 0.0075, 5, 16), at(rx, y + 0.008 + c * 0.012, rz, Math.PI / 2, 0, 0))
  }
  // a few cannon-balls in a stack by the forecastle
  for (const [bx, bz, by] of [[0, 0, 0], [0.026, 0, 0], [0.013, 0.022, 0], [0.013, 0.008, 0.02]] as const) parts.add('iron', new THREE.SphereGeometry(0.012, 8, 6), at(xAt(0.84) + bx, 0.292 + by, -0.2 + bz))

  const flag: FlagSpec = { x: flagTop.x, y: flagTop.y - 0.02, length: 0.44, height: 0.28 }
  // the flag's staff
  const staff = between(V3(flagTop.x, flagTop.y, 0), V3(flagTop.x, flagTop.y + 0.2, 0), 0.008, 0.005, 6)
  parts.add('wood', staff.geo, staff.matrix)
  return { parts: parts.build(), sails, flag: { ...flag, y: flagTop.y + 0.1 }, lanterns }
}
