import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * A mid-engined supercar, modelled from nothing but maths: the body is a height field over the car's plan view (its outline, its lengthwise profile, its
 * shoulders, haunches, wheel arches and cabin are all functions), and every panel, light, vent and window is a patch laid on that same surface, so they
 * sit on the paint exactly. Wheels, mirrors, splitter and the interior are extruded or lathed shapes.
 *
 * The car lies along z: its nose is at -z (v = +2.4 in the car's own plan coordinates: x across, v along, nose positive), its tail at +z. y is up.
 */

const VMAX = 2.4
const VMIN = -2.4
const FLOOR = 0.14 // the top of the dark under-tray
const CAB_FLOOR = 0.5 // the floor of the cabin

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const gauss = (x: number) => Math.exp(-x * x)

/** A smooth curve through the points (a cubic Hermite spline, tangents from the neighbours). */
function curve(pts: [number, number][]) {
  const n = pts.length
  const m = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    return (b[1] - a[1]) / (b[0] - a[0])
  })
  return (v: number) => {
    if (v <= pts[0][0]) return pts[0][1]
    if (v >= pts[n - 1][0]) return pts[n - 1][1]
    let i = 0
    while (v > pts[i + 1][0]) i++
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = x1 - x0
    const t = (v - x0) / h
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1]
  }
}

/** Half the width of the car along its length: the pointed nose, the flared front fenders, the waist at the doors, the wide rear haunches, the narrow tail. */
const HW = curve([
  [-2.4, 0.4], [-2.3, 0.62], [-2.1, 0.84], [-1.8, 1.03], [-1.4, 1.17], [-1.0, 1.12], [-0.5, 0.99], [0, 0.95],
  [0.5, 0.98], [0.95, 1.05], [1.4, 1.1], [1.8, 1.0], [2.1, 0.78], [2.3, 0.46], [2.4, 0.2],
])
/** The height of the body along its middle: a low nose, the hood rising to the windscreen, the high rear deck falling to the tail. */
const LEN = curve([
  [-2.4, 0.42], [-2.25, 0.58], [-1.9, 0.78], [-1.3, 0.86], [-0.6, 0.82], [0, 0.76], [0.6, 0.74], [1.1, 0.72], [1.7, 0.6], [2.2, 0.36], [2.4, 0.26],
])

/** The wheels: where each is (across, along), its radius and width. The arches are cut round them. */
const WHEELS = [
  { cx: 0.86, cv: 1.4, ax: 0.17, av: 0.46, r: 0.37, w: 0.28 },
  { cx: 0.9, cv: -1.3, ax: 0.19, av: 0.5, r: 0.39, w: 0.34 },
]

const dCab = (x: number, v: number) => (Math.abs(x) / 0.66) ** 2.4 + Math.abs((v - 0.15) / 1.0) ** 3
const cab = (x: number, v: number) => 0.3 * (1 - sstep(0.4, 1.0, dCab(x, v)))
const dEng = (x: number, v: number) => (Math.abs(x) / 0.6) ** 3 + Math.abs((v + 1.5) / 0.65) ** 3

/** The height of the paint at (x, v), with the cabin left open (its glass is over it) and the arches cut. */
function Hbase(x: number, v: number) {
  const hw = HW(v)
  const t = clamp(Math.abs(x) / hw)
  let h = LEN(v) * (1 - 0.32 * sstep(0.78, 1, t)) * (1 - 0.05 * t * t)
  h += 0.035 * gauss((t - 0.8) / 0.08) // the shoulder line
  h += 0.07 * gauss((Math.abs(x) - 0.95) / 0.25) * gauss((v - 1.4) / 0.7) // the front fenders
  h += 0.09 * gauss((Math.abs(x) - 0.98) / 0.28) * gauss((v + 1.3) / 0.8) // the rear haunches
  h -= 0.022 * gauss(x / 0.08) * sstep(0.9, 1.3, v) // the crease down the hood
  h += 0.05 * (1 - sstep(0.5, 1, dEng(x, v))) // the engine cover, a little proud
  for (const w of WHEELS) {
    const d = (((Math.abs(x) - w.cx) / w.ax) ** 4 + ((v - w.cv) / w.av) ** 4) ** 0.25
    h = lerp(0.1, h, sstep(1.0, 1.35, d))
  }
  return h
}
const Hbody = (x: number, v: number) => lerp(CAB_FLOOR, Hbase(x, v), sstep(0.78, 0.95, dCab(x, v)))
const Hglass = (x: number, v: number) => Hbase(x, v) + cab(x, v)

type Mat = THREE.Material

const point = (x: number, y: number, v: number) => new THREE.Vector3(x, y, -v)

/** The painted body: a mesh over the whole plan, plus its side walls down to the under-tray. */
function bodyGeometry() {
  const NV = 480
  const NX = 96
  const pos: number[] = []
  const idx: number[] = []
  const top = (i: number, j: number) => i * NX + j
  for (let i = 0; i < NV; i++) {
    const v = lerp(VMIN, VMAX, i / (NV - 1))
    const hw = HW(v)
    for (let j = 0; j < NX; j++) {
      const x = (-1 + (2 * j) / (NX - 1)) * hw
      pos.push(x, Hbody(x, v), -v)
    }
  }
  for (let i = 0; i < NV - 1; i++) {
    for (let j = 0; j < NX - 1; j++) {
      const a = top(i, j)
      const b = top(i + 1, j)
      const c = top(i, j + 1)
      const d = top(i + 1, j + 1)
      idx.push(a, c, b, b, c, d)
    }
  }
  // the walls: each edge of the top, dropped to the floor
  const base = pos.length / 3
  let n = 0
  const wall = (ring: number[]) => {
    const first = base + n
    for (const k of ring) {
      pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2])
      pos.push(pos[k * 3], FLOOR, pos[k * 3 + 2])
      n += 2
    }
    for (let k = 0; k < ring.length - 1; k++) {
      const a = first + k * 2
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
  }
  wall(Array.from({ length: NV }, (_, i) => top(i, 0)))
  wall(Array.from({ length: NV }, (_, i) => top(i, NX - 1)))
  wall(Array.from({ length: NX }, (_, j) => top(0, j)))
  wall(Array.from({ length: NX }, (_, j) => top(NV - 1, j)))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A strip of the surface, between -w(v) and +w(v) across, from v0 to v1, at a height `h` (the glass, the roof, the slats). */
function strip(v0: number, v1: number, w: (v: number) => number, h: (x: number, v: number) => number, lift: number, nv = 60, nx = 30) {
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i < nv; i++) {
    const v = lerp(v0, v1, i / (nv - 1))
    const hw = Math.max(0, w(v))
    for (let j = 0; j < nx; j++) {
      const x = (-1 + (2 * j) / (nx - 1)) * hw
      pos.push(x, h(x, v) + lift, -v)
    }
  }
  for (let i = 0; i < nv - 1; i++) {
    for (let j = 0; j < nx - 1; j++) {
      const a = i * nx + j
      const b = (i + 1) * nx + j
      const c = a + 1
      const d = b + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A polygon, given in (x, v), laid on the paint: triangulated, cut into small pieces and set on the surface, so it follows its curve. */
function patch(pts: [number, number][], lift = 0.008, mirror = true, levels = 3, h: (x: number, v: number) => number = Hbody) {
  const make = (poly: [number, number][]) => {
    const contour = poly.map(([x, v]) => new THREE.Vector2(x, v))
    let tris: [number, number][][] = THREE.ShapeUtils.triangulateShape(contour, []).map((f) => f.map((i) => poly[i]))
    for (let l = 0; l < levels; l++) {
      const next: [number, number][][] = []
      for (const [a, b, c] of tris) {
        const ab: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        const bc: [number, number] = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]
        const ca: [number, number] = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]
        next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca])
      }
      tris = next
    }
    const pos: number[] = []
    for (const t of tris) {
      const p = t.map(([x, v]) => point(x, h(x, v) + lift, v))
      // wind every triangle so it faces up
      const up = (p[1].z - p[0].z) * (p[2].x - p[0].x) - (p[1].x - p[0].x) * (p[2].z - p[0].z)
      const order = up > 0 ? [0, 1, 2] : [0, 2, 1]
      for (const k of order) pos.push(p[k].x, p[k].y, p[k].z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }
  const parts = [make(pts)]
  if (mirror) parts.push(make(pts.map(([x, v]) => [-x, v] as [number, number]).reverse()))
  const g = mergeVertices(mergeGeometries(parts)!, 1e-4)
  g.computeVertexNormals()
  return g
}

/** A thin line from (x0, v0) to (x1, v1), as a patch. */
const line = (x0: number, v0: number, x1: number, v1: number, w = 0.012, lift = 0.006): THREE.BufferGeometry => {
  const dx = x1 - x0
  const dv = v1 - v0
  const L = Math.hypot(dx, dv) || 1
  const nx = (-dv / L) * (w / 2)
  const nv = (dx / L) * (w / 2)
  return patch([[x0 + nx, v0 + nv], [x1 + nx, v1 + nv], [x1 - nx, v1 - nv], [x0 - nx, v0 - nv]], lift, true, 4)
}

/** The outline of the car's plan as a closed polygon (x, v), `grow` larger all round. */
function outline(grow: number, vMin = VMIN, vMax = VMAX) {
  const pts: THREE.Vector2[] = []
  const N = 120
  for (let i = 0; i <= N; i++) {
    const v = lerp(vMax, vMin, i / N)
    pts.push(new THREE.Vector2(HW(clamp(v, VMIN, VMAX)) + grow, v))
  }
  for (let i = N; i >= 0; i--) {
    const v = lerp(vMax, vMin, i / N)
    pts.push(new THREE.Vector2(-HW(clamp(v, VMIN, VMAX)) - grow, v))
  }
  return pts
}

/** A shape drawn in the plan (x, v), extruded up to a height, and put in place. */
function slab(pts: THREE.Vector2[], y0: number, depth: number, bevel = 0.01) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 16 })
  g.rotateX(-Math.PI / 2) // the plan's v becomes -z, the extrusion becomes up
  g.translate(0, y0, 0)
  return g
}
const rounded = (cx: number, cv: number, w: number, l: number, r: number) => {
  const s = new THREE.Shape()
  const x0 = cx - w / 2
  const x1 = cx + w / 2
  const v0 = cv - l / 2
  const v1 = cv + l / 2
  s.moveTo(x0 + r, v0).lineTo(x1 - r, v0).quadraticCurveTo(x1, v0, x1, v0 + r).lineTo(x1, v1 - r).quadraticCurveTo(x1, v1, x1 - r, v1)
  s.lineTo(x0 + r, v1).quadraticCurveTo(x0, v1, x0, v1 - r).lineTo(x0, v0 + r).quadraticCurveTo(x0, v0, x0 + r, v0)
  return s.getPoints(10)
}

function materials() {
  const offset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0x9d0b14, metalness: 0.62, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 0.85, side: THREE.DoubleSide }),
    paintTop: new THREE.MeshPhysicalMaterial({ color: 0x9d0b14, metalness: 0.62, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 0.85, ...offset }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1119, metalness: 0.1, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x0e0f11, metalness: 0.3, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.45, ...offset }),
    trim: new THREE.MeshStandardMaterial({ color: 0x050607, metalness: 0.1, roughness: 0.7, envMapIntensity: 0.3, ...offset }),
    led: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd7ecff, emissiveIntensity: 2.2, roughness: 0.3, ...offset }),
    tail: new THREE.MeshStandardMaterial({ color: 0x4a0000, emissive: 0xff1010, emissiveIntensity: 2.4, roughness: 0.35, ...offset }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, metalness: 0, roughness: 0.88, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ color: 0x70757c, metalness: 1, roughness: 0.28 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.4 }),
    caliper: new THREE.MeshPhysicalMaterial({ color: 0xd11414, metalness: 0.3, roughness: 0.35, clearcoat: 1 }),
    titaniumPipe: new THREE.MeshStandardMaterial({ color: 0xa39e96, metalness: 1, roughness: 0.34, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0, roughness: 0.75, envMapIntensity: 0.5 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.12 }),
  }
}
type Mats = ReturnType<typeof materials>

/** One wheel, its axle along x and its outer face toward +x: the tyre, the alloy with its spokes, the brake disc and caliper. */
function wheel(r: number, w: number, m: Mats) {
  const g = new THREE.Group()
  const ri = r - 0.12
  const prof = [
    [ri, -w * 0.46], [ri + 0.035, -w * 0.5], [r - 0.05, -w * 0.51], [r - 0.012, -w * 0.41], [r, -w * 0.25], [r, 0], [r, w * 0.25], [r - 0.012, w * 0.41], [r - 0.05, w * 0.51], [ri + 0.035, w * 0.5], [ri, w * 0.46],
  ].map(([a, b]) => new THREE.Vector2(a, b))
  const tyre = new THREE.LatheGeometry(prof, 56)
  tyre.rotateZ(-Math.PI / 2)
  g.add(new THREE.Mesh(tyre, m.rubber))
  const axle = (rad: number, len: number, x: number, mat: Mat) => {
    const c = new THREE.CylinderGeometry(rad, rad, len, 40)
    c.rotateZ(-Math.PI / 2)
    c.translate(x, 0, 0)
    return new THREE.Mesh(c, mat)
  }
  g.add(axle(ri - 0.004, w * 0.84, 0, m.rim)) // the barrel
  g.add(axle(ri - 0.02, 0.02, w / 2 - 0.05, m.carbon)) // the dark face behind the spokes
  g.add(axle(0.215, 0.018, w / 2 - 0.15, m.disc)) // the brake disc
  g.add(axle(0.05, 0.05, w / 2 - 0.02, m.chrome)) // the hub
  const spoke = new THREE.BoxGeometry(0.026, ri - 0.07, 0.055)
  spoke.translate(0, (ri - 0.07) / 2 + 0.04, 0)
  for (let k = 0; k < 10; k++) {
    const s = new THREE.Mesh(spoke, m.rim)
    s.position.x = w / 2 - 0.04
    s.rotation.x = (k / 10) * Math.PI * 2
    g.add(s)
  }
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.2), m.caliper)
  cal.position.set(w / 2 - 0.15, ri * 0.72, 0)
  g.add(cal)
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : null))
  return g
}

/** The whole car, as a group lying along z, nose toward -z. */
export function buildCar() {
  const m = materials()
  const car = new THREE.Group()
  const add = (g: THREE.BufferGeometry, mat: Mat, shadow = true) => {
    const mesh = new THREE.Mesh(g, mat)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    car.add(mesh)
    return mesh
  }

  // ---- the body, the under-tray and the splitter ----
  add(bodyGeometry(), m.paint)
  add(slab(outline(0.02, -2.46, 2.44), 0.02, FLOOR - 0.02, 0.012), m.carbon)
  add(slab([new THREE.Vector2(-0.98, 2.2), new THREE.Vector2(-0.8, 2.52), new THREE.Vector2(0.8, 2.52), new THREE.Vector2(0.98, 2.2), new THREE.Vector2(0.4, 2.36), new THREE.Vector2(-0.4, 2.36)], 0.03, 0.05, 0.008), m.carbon) // front splitter
  add(slab([new THREE.Vector2(-0.46, 2.46), new THREE.Vector2(-0.38, 2.52), new THREE.Vector2(0.38, 2.52), new THREE.Vector2(0.46, 2.46)].reverse(), 0.085, 0.015, 0.004), m.trim)

  // ---- patches laid on the paint, collected by material and merged ----
  const lay = new Map<Mat, THREE.BufferGeometry[]>()
  const put = (mat: Mat, g: THREE.BufferGeometry) => {
    const list = lay.get(mat) ?? []
    list.push(g)
    lay.set(mat, list)
  }

  // the cabin: its dark floor, then the glass over it, the roof on top, and the pillars
  put(m.carbon, strip(-0.9, 1.0, (v) => 0.66 * Math.max(0, 0.72 - Math.abs((v - 0.15) / 1.0) ** 3) ** (1 / 2.4), () => CAB_FLOOR, 0.012))
  put(m.paintTop, strip(-0.52, 0.55, (v) => 0.66 * Math.max(0, 0.3 - Math.abs((v - 0.15) / 1.0) ** 3) ** (1 / 2.4), Hglass, 0.012))
  put(m.paintTop, patch([[0.38, 0.52], [0.62, 0.74], [0.6, 0.8], [0.36, 0.58]], 0.006, true, 3, Hglass)) // the A pillars
  put(m.paintTop, patch([[0.42, -0.56], [0.64, -0.36], [0.62, -0.28], [0.4, -0.5]], 0.006, true, 3, Hglass)) // the B pillars
  // the door lines, the handles, the side intakes
  put(m.trim, line(0.72, 0.8, 0.96, 0.84))
  put(m.trim, line(0.72, 0.8, 0.7, -0.3))
  put(m.trim, line(0.7, -0.3, 0.94, -0.34))
  put(m.carbon, patch([[0.86, -0.12], [0.89, -0.18], [0.89, -0.26], [0.86, -0.22]], 0.01))
  put(m.trim, patch([[0.8, -0.4], [0.97, -0.5], [0.99, -1.0], [0.8, -0.82]], 0.02, true, 4))
  for (let k = 0; k < 4; k++) put(m.carbon, line(0.82, -0.52 - 0.1 * k, 0.97, -0.58 - 0.1 * k, 0.018, 0.02))

  // the hood: the vents, the lines of its panel, the crease
  for (let k = 0; k < 4; k++) put(m.trim, patch([[0.18, 1.2 + 0.1 * k], [0.46, 1.27 + 0.1 * k], [0.46, 1.32 + 0.1 * k], [0.18, 1.25 + 0.1 * k]], 0.012))
  put(m.trim, line(0.0, 1.18, 0.0, 2.1, 0.008))
  put(m.trim, line(0.6, 1.14, 0.72, 1.95, 0.01))
  put(m.trim, line(0.72, 1.95, 0.5, 2.2, 0.01))

  // the nose: the central intake, the side intakes, and the lights
  put(m.trim, patch([[0.0, 2.28], [0.46, 2.26], [0.36, 2.14], [0.0, 2.1]], 0.01))
  put(m.carbon, patch([[0.0, 2.1], [0.36, 2.14], [0.3, 2.04], [0.0, 2.0]], 0.01))
  put(m.trim, patch([[0.52, 2.2], [0.7, 2.13], [0.78, 2.0], [0.52, 2.06]], 0.01))
  put(m.trim, patch([[0.38, 2.06], [0.82, 1.93], [0.84, 1.84], [0.6, 1.9], [0.42, 1.98]], 0.02, true, 4)) // the headlight housing
  put(m.led, patch([[0.45, 2.02], [0.76, 1.92], [0.78, 1.88], [0.5, 1.97]], 0.03, true, 4)) // its sharp LED strip

  // the engine cover: dark glass, and its slats; the tail
  put(m.glass, strip(-2.12, -0.92, (v) => 0.52 * Math.max(0, 1 - Math.abs((v + 1.52) / 0.62) ** 4) ** 0.5, Hbase, 0.012))
  put(m.trim, strip(-2.1, -0.94, (v) => 0.5 * Math.max(0, 1 - Math.abs((v + 1.52) / 0.62) ** 4) ** 0.5, Hbase, 0.008))
  for (let k = 0; k < 9; k++) {
    const v0 = -2.04 + 0.12 * k
    put(m.carbon, strip(v0, v0 + 0.055, (v) => 0.5 * Math.max(0, 1 - Math.abs((v + 1.52) / 0.62) ** 4) ** 0.5, Hbase, 0.026, 4, 28))
  }
  put(m.tail, patch([[0.16, -2.16], [0.58, -2.11], [0.62, -2.23], [0.2, -2.29]], 0.03, true, 4)) // the tail light clusters
  put(m.tail, patch([[0.16, -2.31], [0.56, -2.26], [0.56, -2.3], [0.16, -2.35]], 0.03, true, 4))
  put(m.tail, strip(-2.37, -2.33, () => 0.5, Hbase, 0.03, 3, 24))
  put(m.trim, patch([[0.0, -2.38], [0.5, -2.34], [0.46, -2.4], [0.0, -2.4]], 0.01))
  for (const [mat, list] of lay) add(mergeGeometries(list)!, mat, false)

  // ---- mirrors, diffuser, exhausts ----
  for (const sx of [1, -1]) {
    const shape = [[0.96, 0.8], [1.14, 0.74], [1.2, 0.64], [1.14, 0.57], [0.96, 0.6]].map(([x, v]) => new THREE.Vector2(x * sx, v))
    add(slab(sx > 0 ? shape : shape.reverse(), 0.7, 0.05, 0.02), m.paintTop)
  }
  for (let k = -3; k <= 3; k++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.12, 0.3), m.carbon)
    fin.position.set(k * 0.13, 0.17, 2.42)
    fin.castShadow = true
    car.add(fin)
  }
  for (const sx of [-1, 1]) {
    const pipe = new THREE.CylinderGeometry(0.065, 0.06, 0.34, 28, 1, true)
    pipe.rotateX(Math.PI / 2)
    const p = new THREE.Mesh(pipe, m.titaniumPipe)
    p.position.set(0.24 * sx, 0.33, 2.38)
    p.castShadow = true
    car.add(p)
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), m.trim)
    core.position.set(0.24 * sx, 0.33, 2.545)
    car.add(core)
  }

  // ---- the interior, seen through the glass ----
  const seat = (sx: number) => {
    add(slab(rounded(0.3 * sx, -0.12, 0.34, 0.5, 0.08), CAB_FLOOR + 0.012, 0.09, 0.03), m.leather) // the cushion
    add(slab(rounded(0.3 * sx, -0.4, 0.34, 0.14, 0.05), CAB_FLOOR + 0.012, 0.3, 0.025), m.leather) // the back
    add(slab(rounded(0.3 * sx, -0.42, 0.2, 0.08, 0.03), CAB_FLOOR + 0.3, 0.1, 0.02), m.leather) // the head restraint
  }
  seat(1)
  seat(-1)
  add(slab(rounded(0, 0.1, 0.12, 0.6, 0.03), CAB_FLOOR + 0.012, 0.1, 0.02), m.carbon) // the centre console
  add(slab(rounded(0, 0.88, 1.0, 0.22, 0.06), CAB_FLOOR + 0.012, 0.16, 0.025), m.leather) // the dashboard
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.017, 12, 36), m.leather)
  wheelRing.position.set(-0.3, CAB_FLOOR + 0.2, -0.64)
  wheelRing.rotation.x = Math.PI / 2 - 0.45
  car.add(wheelRing)

  // ---- the wheels ----
  for (const w of WHEELS) {
    const one = wheel(w.r, w.w, m)
    for (const sx of [1, -1]) {
      const c = one.clone()
      c.position.set(w.cx * sx, w.r, -w.cv)
      c.scale.x = sx
      car.add(c)
    }
  }
  return car
}