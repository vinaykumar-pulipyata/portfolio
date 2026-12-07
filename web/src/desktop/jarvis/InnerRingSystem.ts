// The four ring systems between the outer structure and the core, each with its own character, depth and motion:
//   4.5  secondary ring    five long arcs, a block in every gap                          turns counter-clockwise, slowly
//   3.9  technical ring    a precision scale facing inward, small calibration blocks     clockwise, with a scanning highlight
//   3.3  segmented ring    24 segments, alternately thick and thin, connector nodes      counter-clockwise, speeding up and slowing
//   2.7  inner ring        three long arcs, a dashed track, radial blocks, a fine scale  clockwise, the fastest
import * as THREE from 'three'
import { deg, LineBuilder, PointBuilder, TAU } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { lineMaterial, nodeMaterial, type Shared } from './shaders'
import { buildTicks } from './RadialTickSystem'

interface Layer {
  group: THREE.Group
  scan?: THREE.ShaderMaterial
}

export class InnerRingSystem {
  readonly group = new THREE.Group()
  private secondary: Layer
  private technical: Layer
  private segmented: Layer
  private inner: Layer
  /** The angle each ring has turned to: speeds are integrated over time, so a change of speed never makes a ring jump. */
  private turn = { secondary: 0, technical: 0, segmented: 0, inner: 0 }
  private materials: THREE.ShaderMaterial[] = []
  private geometries: THREE.BufferGeometry[] = []

  constructor(shared: Shared, detail: number) {
    const mat = (m: THREE.ShaderMaterial) => (this.materials.push(m), m)
    const geo = (g: THREE.BufferGeometry) => (this.geometries.push(g), g)
    const lines = (b: LineBuilder, m: THREE.ShaderMaterial) => new THREE.LineSegments(geo(b.build()), m)
    const nodes = (p: PointBuilder, color: THREE.Color) => new THREE.Points(geo(p.build()), mat(nodeMaterial(shared, color)))
    const fine = Math.max(0.5, detail)

    // ---------------------------------------------------------------- 4.5: the secondary ring
    {
      const g = new THREE.Group()
      g.position.z = -0.5
      const b = new LineBuilder()
      const p = new PointBuilder()
      for (let i = 0; i < 5; i++) {
        const a0 = deg(10 + i * 72)
        const a1 = a0 + deg(50)
        b.arc(4.5, a0, a1, 0.9, { lines: 2, spacing: 0.018 })
        b.arc(4.42, a0 + deg(6), a1 - deg(6), 0.3)
        for (const a of [a0, a1]) {
          b.radial(a, 4.42, 4.58, 0.8)
          p.polar(a, 4.5, 0.085, 1, 0, i)
        }
        b.block(a1 + deg(11), 4.5, 0.09, 0.2, 0.8) // a block in the middle of the gap that follows
      }
      const m = mat(lineMaterial(shared, { color: PALETTE.secondary, opacity: 0.9, scan: 0.7, tail: 0.6 }))
      g.add(lines(b, m), nodes(p, PALETTE.highlight))
      this.secondary = { group: g, scan: m }
    }

    // ---------------------------------------------------------------- 3.9: the technical ring
    {
      const g = new THREE.Group()
      g.position.z = -0.3
      const b = new LineBuilder()
      buildTicks(b, { radius: 3.9, count: Math.round(240 * fine), dir: -1, size: 0.8 })
      b.circle(3.82, 0.18)
      const nBlocks = Math.round(24 * fine)
      for (let i = 0; i < nBlocks; i++) b.block((i / nBlocks) * TAU, 4.0, i % 3 === 0 ? 0.1 : 0.06, i % 3 === 0 ? 0.2 : 0.12, i % 3 === 0 ? 0.9 : 0.5)
      for (const a of [30, 150, 270]) b.arc(4.08, deg(a), deg(a + 40), 0.8, { lines: 2, spacing: 0.016 })
      const m = mat(lineMaterial(shared, { color: PALETTE.primary, opacity: 0.85, scan: 1.1, tail: 0.8 }))
      g.add(lines(b, m))
      this.technical = { group: g, scan: m }
    }

    // ---------------------------------------------------------------- 3.3: the segmented ring
    {
      const g = new THREE.Group()
      g.position.z = -0.1
      const b = new LineBuilder()
      const p = new PointBuilder()
      const N = 24
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * TAU
        const a1 = a0 + deg(12)
        if (i % 2 === 0) b.arc(3.3, a0, a1, 0.95, { lines: 3, spacing: 0.017 })
        else b.arc(3.3, a0, a1, 0.6)
        b.arc(3.2, a0 + deg(1.5), a1 - deg(1.5), 0.22)
        b.arc(3.4, a0 + deg(1.5), a1 - deg(1.5), 0.22)
        const gap = a1 + deg(1.5)
        b.radial(gap, 3.22, 3.38, 0.7)
        p.polar(gap, 3.3, 0.075, 1, 0, i)
        if (i % 5 === 0) b.block(a0 + deg(6), 3.3, 0.2, 0.11, 0.9)
      }
      const m = mat(lineMaterial(shared, { color: PALETTE.secondary, opacity: 0.95, scan: 1.0, tail: 0.5 }))
      g.add(lines(b, m), nodes(p, PALETTE.highlight))
      this.segmented = { group: g, scan: m }
    }

    // ---------------------------------------------------------------- 2.7: the inner ring
    {
      const g = new THREE.Group()
      g.position.z = 0.15
      const b = new LineBuilder()
      const p = new PointBuilder()
      ;[[0, 100], [120, 220], [240, 340]].forEach(([a0, a1], i) => {
        b.arc(2.7, deg(a0), deg(a1), i % 2 ? 0.55 : 0.95, { lines: i % 2 ? 1 : 3, spacing: 0.016 })
        for (const a of [a0, a1]) p.polar(deg(a), 2.7, 0.07, 1, 0, i)
      })
      const dashes = Math.round(72 * fine)
      for (let i = 0; i < dashes; i++) {
        const a = (i / dashes) * TAU
        b.arc(2.6, a, a + (TAU / dashes) * 0.5, 0.5, { segments: 2 })
      }
      for (let i = 0; i < 12; i++) b.block((i / 12) * TAU + deg(10), 2.7, 0.16, 0.1, 0.8)
      buildTicks(b, { radius: 2.48, count: Math.round(180 * fine), dir: -1, size: 0.7 })
      const m = mat(lineMaterial(shared, { color: PALETTE.primary, opacity: 0.9, scan: 0.9, tail: 0.7 }))
      g.add(lines(b, m), nodes(p, PALETTE.core))
      this.inner = { group: g, scan: m }
    }

    this.group.add(this.secondary.group, this.technical.group, this.segmented.group, this.inner.group)
  }

  update(a: Anim) {
    const k = 1 + 0.7 * a.energy
    const w = this.turn
    w.secondary += a.dt * 0.045 * k
    w.technical -= a.dt * 0.07 * k
    w.segmented += a.dt * 0.11 * k * (1 + 0.35 * Math.cos(a.t * 0.25)) // eases between faster and slower turns
    w.inner -= a.dt * 0.16 * k
    this.secondary.group.rotation.z = w.secondary
    this.technical.group.rotation.z = w.technical
    this.segmented.group.rotation.z = w.segmented
    this.inner.group.rotation.z = w.inner
    if (this.secondary.scan) this.secondary.scan.uniforms.uScan.value = -a.t * 0.5
    if (this.technical.scan) this.technical.scan.uniforms.uScan.value = a.t * 0.9
    if (this.segmented.scan) this.segmented.scan.uniforms.uScan.value = -a.t * 1.15 + 1.3
    if (this.inner.scan) this.inner.scan.uniforms.uScan.value = a.t * 1.4 + 3.1
  }

  dispose() {
    this.materials.forEach((m) => m.dispose())
    this.geometries.forEach((g) => g.dispose())
  }
}
