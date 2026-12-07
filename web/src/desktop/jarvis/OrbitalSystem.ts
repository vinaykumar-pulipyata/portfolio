// Elliptical orbits in real 3D around the core: each in its own tilted plane, some passing in front of the core and some
// behind, with a bright body moving along it and a fading trail. The planes precess very slowly, so the orbits cross and uncross.
import * as THREE from 'three'
import { LineBuilder, PointBuilder, TAU } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { lineMaterial, nodeMaterial, type Shared } from './shaders'

const TRAIL = 18

interface Orbit {
  group: THREE.Group
  trail: THREE.BufferAttribute
  a: number
  b: number
  speed: number
  tiltY: number
  index: number
}

const SPECS = [
  { a: 2.35, b: 1.45, tilt: [1.15, 0.0, 0.25], speed: 0.42, phase: 0.3, color: PALETTE.primary },
  { a: 2.1, b: 1.7, tilt: [-0.7, 0.5, 0.0], speed: -0.31, phase: 2.1, color: PALETTE.secondary },
  { a: 1.95, b: 0.95, tilt: [0.25, -0.9, 1.0], speed: 0.55, phase: 4.0, color: PALETTE.highlight },
  { a: 2.45, b: 1.05, tilt: [1.5, 0.3, -0.7], speed: -0.26, phase: 5.2, color: PALETTE.primary },
  { a: 1.75, b: 1.3, tilt: [-0.2, 0.2, 0.6], speed: 0.7, phase: 1.1, color: PALETTE.secondary },
] as const

export class OrbitalSystem {
  readonly group = new THREE.Group()
  private orbits: Orbit[] = []
  private phase: number[] = SPECS.map((s) => s.phase)
  private materials: THREE.Material[] = []
  private geometries: THREE.BufferGeometry[] = []

  constructor(shared: Shared) {
    const mat = <T extends THREE.Material>(m: T): T => (this.materials.push(m), m)
    const geo = <T extends THREE.BufferGeometry>(g: T): T => (this.geometries.push(g), g)
    SPECS.forEach((s, i) => {
      const g = new THREE.Group()
      g.rotation.set(s.tilt[0], s.tilt[1], s.tilt[2])
      // the path: a thin ellipse, brighter where the body is likely to be seen against dark
      const lb = new LineBuilder()
      const n = 144
      for (let k = 0; k < n; k++) {
        const t0 = (k / n) * TAU
        const t1 = ((k + 1) / n) * TAU
        lb.segment(Math.cos(t0) * s.a, Math.sin(t0) * s.b, 0, Math.cos(t1) * s.a, Math.sin(t1) * s.b, 0, 0.32 + 0.18 * Math.cos(t0 * 2 + i))
      }
      g.add(new THREE.LineSegments(geo(lb.build()), mat(lineMaterial(shared, { color: s.color, opacity: 0.85 }))))
      // the body and its trail: 18 points, the first the body itself, the rest fading behind it
      const pb = new PointBuilder()
      for (let j = 0; j < TRAIL; j++) pb.add(0, 0, 0, j === 0 ? 0.16 : 0.1 * (1 - j / TRAIL), j === 0 ? 1 : Math.pow(1 - j / TRAIL, 1.6) * 0.8, i)
      const geometry = geo(pb.build())
      const trail = geometry.attributes.position as THREE.BufferAttribute
      trail.setUsage(THREE.DynamicDrawUsage)
      const points = new THREE.Points(geometry, mat(nodeMaterial(shared, PALETTE.core)))
      points.frustumCulled = false
      g.add(points)
      this.group.add(g)
      this.orbits.push({ group: g, trail, a: s.a, b: s.b, speed: s.speed, tiltY: s.tilt[1], index: i })
    })
  }

  update(a: Anim) {
    const k = 1 + 0.8 * a.energy
    this.orbits.forEach((o) => {
      this.phase[o.index] += a.dt * o.speed * k
      const ph = this.phase[o.index]
      const dir = Math.sign(o.speed)
      for (let j = 0; j < TRAIL; j++) {
        const t = ph - dir * j * 0.05
        o.trail.setXYZ(j, Math.cos(t) * o.a, Math.sin(t) * o.b, 0)
      }
      o.trail.needsUpdate = true
      o.group.rotation.y = o.tiltY + 0.25 * Math.sin(a.t * 0.06 + o.index * 1.7) // precession
    })
  }

  dispose() {
    this.materials.forEach((m) => m.dispose())
    this.geometries.forEach((g) => g.dispose())
  }
}
