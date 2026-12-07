// The outermost structure (radius about 5.0 to 5.6): interrupted arcs with luminous end nodes and radial connectors, a dashed
// ring, the finest tick scale of all, and four angular indicators. The two arc rings turn the opposite way to each other.
import * as THREE from 'three'
import { deg, LineBuilder, PointBuilder, TAU } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { lineMaterial, nodeMaterial, type Shared } from './shaders'
import { tickMesh } from './RadialTickSystem'

export class OuterRingSystem {
  readonly group = new THREE.Group()
  private ring: THREE.Group
  private dashed: THREE.Group
  private scale: THREE.Group
  private materials: THREE.ShaderMaterial[] = []
  private geometries: THREE.BufferGeometry[] = []
  private arcMat: THREE.ShaderMaterial
  private turn = { ring: 0, dashed: 0, scale: 0 } // the angles, integrated from the speeds

  constructor(shared: Shared, detail: number) {
    const mat = (m: THREE.ShaderMaterial) => (this.materials.push(m), m)
    const geo = (g: THREE.BufferGeometry) => (this.geometries.push(g), g)
    this.group.position.z = -0.8

    // ---- r 5.5: long arcs with gaps, some drawn thick (three parallel lines), end nodes, radial connectors
    this.arcMat = mat(lineMaterial(shared, { color: PALETTE.primary, opacity: 0.95, scan: 0.9, tail: 0.9 }))
    const big = new LineBuilder()
    const nodes = new PointBuilder()
    const arcs: [number, number, boolean][] = [[8, 62, true], [70, 95, false], [104, 170, true], [178, 196, false], [205, 262, true], [270, 285, false], [292, 352, true]]
    arcs.forEach(([a0, a1, thick], i) => {
      big.arc(5.5, deg(a0), deg(a1), thick ? 0.95 : 0.6, { lines: thick ? 3 : 1, spacing: 0.014 })
      for (const a of [a0, a1]) {
        big.radial(deg(a), 5.34, 5.5, 0.7, 0.9)
        nodes.polar(deg(a), 5.5, 0.1, 1, 0, i)
      }
    })
    this.ring = new THREE.Group()
    this.ring.add(new THREE.LineSegments(geo(big.build()), this.arcMat), new THREE.Points(geo(nodes.build()), mat(nodeMaterial(shared, PALETTE.highlight))))

    // ---- r 5.38: a dashed ring (short arcs and gaps) with a block every 30 degrees and four angular indicators
    const dash = new LineBuilder()
    const dashNodes = new PointBuilder()
    const n = Math.round(72 * Math.max(0.5, detail))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU
      dash.arc(5.38, a, a + (TAU / n) * 0.55, i % 6 === 0 ? 0.9 : 0.45, { segments: 2 })
    }
    for (let i = 0; i < 12; i++) {
      dash.block((i / 12) * TAU + deg(15), 5.38, 0.07, 0.16, 0.7)
      dashNodes.polar((i / 12) * TAU, 5.38, 0.07, 0.8, 0, i)
    }
    this.dashed = new THREE.Group()
    this.dashed.add(new THREE.LineSegments(geo(dash.build()), mat(lineMaterial(shared, { color: PALETTE.secondary, opacity: 0.8, scan: 0.7, tail: 0.5 }))), new THREE.Points(geo(dashNodes.build()), mat(nodeMaterial(shared, PALETTE.primary))))

    // ---- the fine scale outside it, and the four indicators (these two stay put, as the reference marks of the instrument)
    this.scale = new THREE.Group()
    this.scale.add(tickMesh({ radius: 5.1, count: Math.round(540 * Math.max(0.5, detail)), dir: 1 }, mat(lineMaterial(shared, { color: PALETTE.secondary, opacity: 0.75, scan: 0.6, tail: 0.4 })), 0))
    const marks = new LineBuilder()
    for (let i = 0; i < 4; i++) {
      marks.bracket((i / 4) * TAU, 5.66, 0.2, 1)
      marks.radial((i / 4) * TAU, 5.42, 5.66, 0.4, 0.9)
    }
    this.group.add(this.ring, this.dashed, this.scale, new THREE.LineSegments(geo(marks.build()), mat(lineMaterial(shared, { color: PALETTE.highlight, opacity: 0.9 }))))
  }

  update(a: Anim) {
    const k = 1 + 0.6 * a.energy
    this.turn.ring -= a.dt * 0.028 * k // clockwise, slow
    this.turn.dashed += a.dt * 0.05 * k // the other way
    this.turn.scale -= a.dt * 0.008 * k
    this.ring.rotation.z = this.turn.ring
    this.dashed.rotation.z = this.turn.dashed
    this.scale.rotation.z = this.turn.scale
    this.arcMat.uniforms.uScan.value = a.t * 0.55 // a bright head running round the long arcs
  }

  dispose() {
    this.materials.forEach((m) => m.dispose())
    this.geometries.forEach((g) => g.dispose())
  }
}
