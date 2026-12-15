// Geometry helpers for the Tumbler: the lofted, faceted hull and the raised armour plates that sit on its faces.
// Everything is built as flat-shaded triangles (no shared normals), so every plate catches light as a hard-surface part.
import * as THREE from 'three'
import { COCKPIT, SECTIONS } from './config'

const V = THREE.Vector3
type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3]

/** The right half of the hull's cross-section at z: bottom, flank, shoulder and top points as [halfWidth, y]. */
export function halfAt(z: number): [number, number][] {
  let i = 0
  while (i < SECTIONS.length - 2 && z > SECTIONS[i + 1][0]) i++
  const a = SECTIONS[i]
  const b = SECTIONS[i + 1]
  const t = THREE.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1)
  const L = (k: number) => a[k] + (b[k] - a[k]) * t
  return [[L(2), L(1)], [L(4), L(3)], [L(6), L(5)], [L(8), L(7)]]
}

/** A point on one of the hull's three side faces (0 lower flank, 1 upper flank, 2 shoulder), u running from the lower to the upper edge. */
export function facePoint(z: number, u: number, face: number, side: number): THREE.Vector3 {
  const h = halfAt(z)
  const a = h[face]
  const b = h[face + 1]
  return new V(side * (a[0] + (b[0] - a[0]) * u), a[1] + (b[1] - a[1]) * u, z)
}

/** The outward normal of a hull face at (z, u). */
export function faceNormal(z: number, u: number, face: number, side: number): THREE.Vector3 {
  const dz = 0.05
  const du = 0.05
  const dZ = facePoint(z + dz, u, face, side).sub(facePoint(z - dz, u, face, side))
  const dU = facePoint(z, Math.min(1, u + du), face, side).sub(facePoint(z, Math.max(0, u - du), face, side))
  const n = new V().crossVectors(dZ, dU).normalize()
  const p = facePoint(z, u, face, side)
  if (n.dot(new V(p.x, p.y - (halfAt(z)[0][1] + halfAt(z)[3][1]) / 2, 0)) < 0) n.negate()
  return n
}

/** A frame sitting on a hull face: +z out of the face, +x along the face toward higher u. Used to bolt small parts onto the hull. */
export function frameOnFace(z: number, u: number, face: number, side: number, lift = 0): THREE.Matrix4 {
  const n = faceNormal(z, u, face, side)
  const p = facePoint(z, u, face, side).addScaledVector(n, lift)
  const tu = facePoint(z, Math.min(1, u + 0.05), face, side).sub(facePoint(z, Math.max(0, u - 0.05), face, side)).normalize()
  tu.addScaledVector(n, -tu.dot(n)).normalize()
  const yy = new V().crossVectors(n, tu)
  return new THREE.Matrix4().makeBasis(tu, yy, n).setPosition(p)
}

const UV = 0.14
/** Flat-shaded geometry from triangles; each is turned to face away from `centre(point)` and given a planar UV for the surface textures. */
export function trisToGeometry(tris: Tri[], centre: (p: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const n = new V()
  const c = new V()
  for (const [a, b, d] of tris) {
    n.crossVectors(b.clone().sub(a), d.clone().sub(a))
    c.copy(a).add(b).add(d).multiplyScalar(1 / 3)
    const flip = n.dot(c.clone().sub(centre(c))) < 0
    const t = flip ? [a, d, b] : [a, b, d]
    n.normalize()
    if (flip) n.negate()
    const ax = Math.abs(n.x)
    const ay = Math.abs(n.y)
    const az = Math.abs(n.z)
    for (const p of t) {
      pos.push(p.x, p.y, p.z)
      if (ay >= ax && ay >= az) uv.push(p.x * UV, p.z * UV)
      else if (ax >= az) uv.push(p.z * UV, p.y * UV)
      else uv.push(p.x * UV, p.y * UV)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): Tri[] => [[a, b, c], [a, c, d]]

/** The faceted hull: cross-sections lofted nose to tail, open along the top where the hatch sits. */
export function hullGeometry(): THREE.BufferGeometry {
  const ring = (z: number) => {
    const [b, f, s, t] = halfAt(z)
    return [new V(-b[0], b[1], z), new V(-f[0], f[1], z), new V(-s[0], s[1], z), new V(-t[0], t[1], z), new V(t[0], t[1], z), new V(s[0], s[1], z), new V(f[0], f[1], z), new V(b[0], b[1], z)]
  }
  const tris: Tri[] = []
  for (let i = 0; i < SECTIONS.length - 1; i++) {
    const a = ring(SECTIONS[i][0])
    const b = ring(SECTIONS[i + 1][0])
    const open = SECTIONS[i][0] >= COCKPIT.z0 - 1e-6 && SECTIONS[i + 1][0] <= COCKPIT.z1 + 1e-6
    for (let e = 0; e < 8; e++) {
      if ((e === 2 || e === 3 || e === 4) && open) continue // the cockpit: the roof shells close this (shoulders and top)
      tris.push(...quad(a[e], a[(e + 1) % 8], b[(e + 1) % 8], b[e]))
    }
  }
  for (const idx of [0, SECTIONS.length - 1]) {
    const r = ring(SECTIONS[idx][0])
    const mid = new V()
    r.forEach((p) => mid.add(p))
    mid.multiplyScalar(1 / 8)
    for (let e = 0; e < 8; e++) tris.push([mid, r[e], r[(e + 1) % 8]])
  }
  const zFirst = SECTIONS[0][0]
  const zLast = SECTIONS[SECTIONS.length - 1][0]
  return trisToGeometry(tris, (p) => {
    if (Math.abs(p.z - zFirst) < 1e-4) return new V(0, p.y, p.z + 1)
    if (Math.abs(p.z - zLast) < 1e-4) return new V(0, p.y, p.z - 1)
    const h = halfAt(p.z)
    return new V(0, (h[0][1] + h[3][1]) / 2, p.z)
  })
}

/** A raised plate standing on four corner points of a surface: `thick` off it along n, `embed` into it. */
function prism(corners: THREE.Vector3[], n: THREE.Vector3, thick: number, embed: number): THREE.BufferGeometry {
  const lo = corners.map((p) => p.clone().addScaledVector(n, -embed))
  const hi = corners.map((p) => p.clone().addScaledVector(n, thick))
  const tris: Tri[] = [...quad(hi[0], hi[1], hi[2], hi[3])]
  for (let i = 0; i < 4; i++) tris.push(...quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
  const mid = new V()
  ;[...lo, ...hi].forEach((p) => mid.add(p))
  mid.multiplyScalar(1 / 8)
  return trisToGeometry(tris, () => mid)
}

/** A raised plate on a hull face: z from z0 to z1, u from u0 to u1, standing `thick` off the surface (and `embed` into it). */
export function facePlate(face: number, side: number, z0: number, z1: number, u0: number, u1: number, thick: number, embed = 0.06): THREE.BufferGeometry {
  const n = faceNormal((z0 + z1) / 2, (u0 + u1) / 2, face, side)
  return prism([facePoint(z0, u0, face, side), facePoint(z1, u0, face, side), facePoint(z1, u1, face, side), facePoint(z0, u1, face, side)], n, thick, embed)
}

/** A raised plate on the hull's top (the hood and the nose): a trapezoid, x0..x1 across at the front edge zF and at the rear edge zR. */
export function topPlate(zF: number, zR: number, x0F: number, x1F: number, x0R: number, x1R: number, thick: number, embed = 0.06): THREE.BufferGeometry {
  const pt = (x: number, z: number) => new V(x, halfAt(z)[3][1], z)
  const c = [pt(x0F, zF), pt(x1F, zF), pt(x1R, zR), pt(x0R, zR)]
  const n = new V().crossVectors(c[1].clone().sub(c[0]), c[3].clone().sub(c[0])).normalize()
  if (n.y < 0) n.negate()
  return prism(c, n, thick, embed)
}

/** A cylinder of radius r running from point a to point b. */
export function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 8): THREE.BufferGeometry {
  const len = a.distanceTo(b)
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1)
  const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize())
  g.applyQuaternion(q)
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return g
}

/** A coil spring along +y of the given length. */
export function springGeometry(radius: number, wire: number, turns: number, length: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = []
  const n = turns * 14
  for (let i = 0; i <= n; i++) {
    const a = (i / 14) * Math.PI * 2
    pts.push(new V(Math.cos(a) * radius, (i / n) * length, Math.sin(a) * radius))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 6, false)
}
