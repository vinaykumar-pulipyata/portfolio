// Geometry builders for the hologram: everything is polar and exact. Lines carry a per-vertex alpha, so one draw call can hold
// bright anchors and faint scales together.
import * as THREE from 'three'

export const TAU = Math.PI * 2
export const deg = (d: number) => (d * Math.PI) / 180

interface ArcOptions {
  z?: number
  /** Segments per arc; by default enough for a smooth curve at this radius and length. */
  segments?: number
  /** Parallel lines, for a thicker stroke. */
  lines?: number
  spacing?: number
}

/** Collects line segments (in pairs of vertices) with an alpha each. */
export class LineBuilder {
  private pos: number[] = []
  private alpha: number[] = []

  segment(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, a0: number, a1 = a0) {
    this.pos.push(x0, y0, z0, x1, y1, z1)
    this.alpha.push(a0, a1)
  }

  /** An arc of the circle of radius r about the z axis, from angle a0 to a1 (radians). */
  arc(r: number, a0: number, a1: number, alpha = 1, o: ArcOptions = {}) {
    const z = o.z ?? 0
    const n = o.segments ?? Math.max(6, Math.ceil(Math.abs(a1 - a0) * r * 10))
    const lines = o.lines ?? 1
    const spacing = o.spacing ?? 0.012
    for (let k = 0; k < lines; k++) {
      const rr = r + (k - (lines - 1) / 2) * spacing
      for (let i = 0; i < n; i++) {
        const t0 = a0 + ((a1 - a0) * i) / n
        const t1 = a0 + ((a1 - a0) * (i + 1)) / n
        this.segment(Math.cos(t0) * rr, Math.sin(t0) * rr, z, Math.cos(t1) * rr, Math.sin(t1) * rr, z, alpha)
      }
    }
  }

  circle(r: number, alpha = 1, o: ArcOptions = {}) {
    this.arc(r, 0, TAU, alpha, o)
  }

  /** A line along the radius at `angle`, from r0 to r1. */
  radial(angle: number, r0: number, r1: number, a0 = 1, a1 = a0, z = 0) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    this.segment(c * r0, s * r0, z, c * r1, s * r1, z, a0, a1)
  }

  /** A rectangle outline centred at polar (angle, r), `radial` long along the radius and `tangent` wide along the circle. */
  block(angle: number, r: number, radial: number, tangent: number, alpha = 1, z = 0) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const p = (u: number, v: number): [number, number] => [c * (r + u) - s * v, s * (r + u) + c * v]
    const hu = radial / 2
    const hv = tangent / 2
    const pts = [p(-hu, -hv), p(hu, -hv), p(hu, hv), p(-hu, hv)]
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = pts[i]
      const [x1, y1] = pts[(i + 1) % 4]
      this.segment(x0, y0, z, x1, y1, z, alpha)
    }
  }

  /** An angle bracket "<" pointing at the centre: its tip at radius r, its arms reaching out to r + size. */
  bracket(angle: number, r: number, size: number, alpha = 1, z = 0) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const p = (u: number, v: number): [number, number] => [c * (r + u) - s * v, s * (r + u) + c * v]
    const [tx, ty] = p(0, 0)
    for (const side of [-1, 1]) {
      const [ax, ay] = p(size, side * size * 0.7)
      this.segment(tx, ty, z, ax, ay, z, alpha)
    }
  }

  /** A full lattice of latitude and longitude lines on a sphere of radius r. */
  sphereGrid(r: number, lats: number, longs: number, alpha = 1) {
    const n = 48
    for (let i = 1; i < lats; i++) {
      const phi = (i / lats) * Math.PI
      const y = Math.cos(phi) * r
      const rr = Math.sin(phi) * r
      for (let k = 0; k < n; k++) {
        const t0 = (k / n) * TAU
        const t1 = ((k + 1) / n) * TAU
        this.segment(Math.cos(t0) * rr, y, Math.sin(t0) * rr, Math.cos(t1) * rr, y, Math.sin(t1) * rr, alpha)
      }
    }
    for (let j = 0; j < longs; j++) {
      const t = (j / longs) * Math.PI
      for (let k = 0; k < n; k++) {
        const p0 = (k / n) * TAU
        const p1 = ((k + 1) / n) * TAU
        const pt = (p: number): [number, number, number] => [Math.sin(p) * Math.cos(t) * r, Math.cos(p) * r, Math.sin(p) * Math.sin(t) * r]
        const a = pt(p0)
        const b = pt(p1)
        this.segment(a[0], a[1], a[2], b[0], b[1], b[2], alpha)
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(this.alpha, 1))
    return g
  }
}

/** Collects glowing points: position, size (world units), alpha and a phase for their pulsing. */
export class PointBuilder {
  private pos: number[] = []
  private size: number[] = []
  private alpha: number[] = []
  private phase: number[] = []
  add(x: number, y: number, z: number, size: number, alpha = 1, phase = 0) {
    this.pos.push(x, y, z)
    this.size.push(size)
    this.alpha.push(alpha)
    this.phase.push(phase)
  }
  polar(angle: number, r: number, size: number, alpha = 1, z = 0, phase = angle) {
    this.add(Math.cos(angle) * r, Math.sin(angle) * r, z, size, alpha, phase)
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(this.size, 1))
    g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(this.alpha, 1))
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(this.phase, 1))
    return g
  }
}
