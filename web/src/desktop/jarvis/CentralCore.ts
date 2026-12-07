// The core: a contained computational energy source rather than a glowing ball. From the middle out:
//   a small white-blue heart, a Fresnel shell bright at its rim with fine lines drifting over it, a wireframe icosphere with
//   bands of energy climbing it, two latitude and longitude shells turning against each other, a lattice of nodes joined by
//   fine lines, three gyroscope rings (each tilted, spinning and slowly precessing) with ticks and nodes, and motes of energy
//   circling through all of it.
import * as THREE from 'three'
import { deg, LineBuilder, PointBuilder, TAU } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { coreLineMaterial, fresnelMaterial, moteMaterial, nodeMaterial, lineMaterial, type Shared } from './shaders'

/** Give plain geometry (a wireframe) the constant per-vertex alpha the line shaders read. */
function withAlpha(g: THREE.BufferGeometry, alpha: number): THREE.BufferGeometry {
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(alpha), 1))
  return g
}

interface Gyro {
  tilt: THREE.Group
  spin: THREE.Group
  tiltBase: [number, number, number]
  speed: number
  precession: number
}

export class CentralCore {
  readonly group = new THREE.Group()
  private wire: THREE.LineSegments
  private shellA: THREE.LineSegments
  private shellB: THREE.LineSegments
  private lattice: THREE.Group
  private gyros: Gyro[] = []
  private heart: THREE.Mesh
  private materials: THREE.Material[] = []
  private geometries: THREE.BufferGeometry[] = []
  private spin = { wire: 0, a: 0, b: 0, lattice: 0, gyro: [0, 0, 0] }

  constructor(shared: Shared, detail: number) {
    const mat = <T extends THREE.Material>(m: T): T => (this.materials.push(m), m)
    const geo = <T extends THREE.BufferGeometry>(g: T): T => (this.geometries.push(g), g)

    // ---- the wire icosphere and the two lat/long shells
    this.wire = new THREE.LineSegments(geo(withAlpha(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.75, 2)), 0.8)), mat(coreLineMaterial(shared, PALETTE.primary, 0.9)))
    const a = new LineBuilder()
    a.sphereGrid(0.9, 8, 14, 0.55)
    this.shellA = new THREE.LineSegments(geo(a.build()), mat(coreLineMaterial(shared, PALETTE.secondary, 0.8)))
    const b = new LineBuilder()
    b.sphereGrid(1.04, 5, 8, 0.4)
    this.shellB = new THREE.LineSegments(geo(b.build()), mat(coreLineMaterial(shared, PALETTE.highlight, 0.6)))

    // ---- the glowing shells: a rim-lit outer one, a brighter inner one, and the white-blue heart
    this.group.add(
      new THREE.Mesh(geo(new THREE.SphereGeometry(0.8, 48, 32)), mat(fresnelMaterial(shared, PALETTE.primary, 0.9, 2.4, 34))),
      new THREE.Mesh(geo(new THREE.SphereGeometry(0.52, 40, 28)), mat(fresnelMaterial(shared, PALETTE.highlight, 0.9, 1.5, 60))),
    )
    this.heart = new THREE.Mesh(geo(new THREE.SphereGeometry(0.2, 32, 24)), mat(fresnelMaterial(shared, PALETTE.core, 1.4, 0.7, 12)))
    this.group.add(this.heart, this.wire, this.shellA, this.shellB)

    // ---- the lattice: nodes on an icosahedron, joined by fine lines
    const ico = new THREE.IcosahedronGeometry(1.2, 1)
    this.lattice = new THREE.Group()
    const pts = new PointBuilder()
    const v = ico.attributes.position
    const seen = new Set<string>()
    for (let i = 0; i < v.count; i++) {
      const key = `${v.getX(i).toFixed(3)},${v.getY(i).toFixed(3)},${v.getZ(i).toFixed(3)}`
      if (seen.has(key)) continue
      seen.add(key)
      pts.add(v.getX(i), v.getY(i), v.getZ(i), 0.085, 1, i)
    }
    this.lattice.add(
      new THREE.LineSegments(geo(withAlpha(new THREE.WireframeGeometry(ico), 0.14)), mat(lineMaterial(shared, { color: PALETTE.highlight, opacity: 0.9 }))),
      new THREE.Points(geo(pts.build()), mat(nodeMaterial(shared, PALETTE.highlight))),
    )
    ico.dispose()
    this.group.add(this.lattice)

    // ---- the three gyroscope rings (the central orbital structure, radius 1.8 and inside)
    const specs: { r: number; tilt: [number, number, number]; speed: number; precession: number; color: THREE.Color }[] = [
      { r: 1.8, tilt: [1.2, 0.2, 0.3], speed: 0.32, precession: 0.05, color: PALETTE.primary },
      { r: 1.5, tilt: [-0.6, 0.9, 0], speed: -0.46, precession: -0.07, color: PALETTE.secondary },
      { r: 1.25, tilt: [0.35, -0.5, 1.1], speed: 0.62, precession: 0.04, color: PALETTE.highlight },
    ]
    specs.forEach((s, i) => {
      const lb = new LineBuilder()
      const nodes = new PointBuilder()
      lb.circle(s.r, 0.7, { lines: 2, spacing: 0.016 })
      const ticks = Math.round(72 * Math.max(0.5, detail))
      for (let k = 0; k < ticks; k++) lb.radial((k / ticks) * TAU, s.r - (k % 6 === 0 ? 0.11 : 0.05), s.r, k % 6 === 0 ? 0.9 : 0.4)
      for (let k = 0; k < 4; k++) nodes.polar(deg(k * 90 + i * 30), s.r, 0.1, 1, 0, k + i)
      const spin = new THREE.Group()
      spin.add(new THREE.LineSegments(geo(lb.build()), mat(lineMaterial(shared, { color: s.color, opacity: 0.9, scan: 1.0, tail: 0.6 }))), new THREE.Points(geo(nodes.build()), mat(nodeMaterial(shared, PALETTE.core))))
      const tilt = new THREE.Group()
      tilt.rotation.set(...s.tilt)
      tilt.add(spin)
      this.group.add(tilt)
      this.gyros.push({ tilt, spin, tiltBase: s.tilt, speed: s.speed, precession: s.precession })
    })

    // ---- the motes of energy
    const count = Math.round(110 * Math.max(0.5, detail))
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      // deterministic spread (a low-discrepancy sequence), so the motes are evenly placed without randomness
      seed[i * 4] = (i * 0.618034) % 1
      seed[i * 4 + 1] = (i * 0.754878) % 1
      seed[i * 4 + 2] = (i * 0.569840) % 1
      seed[i * 4 + 3] = i % 2
    }
    const motes = geo(new THREE.BufferGeometry())
    motes.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3))
    motes.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
    const points = new THREE.Points(motes, mat(moteMaterial(shared, PALETTE.highlight)))
    points.frustumCulled = false // its positions are computed on the GPU, so the (empty) bounding sphere would cull it
    this.group.add(points)

    this.group.rotation.set(0.35, 0, 0.12)
  }

  update(a: Anim) {
    const k = 1 + 0.8 * a.energy
    const s = this.spin
    s.wire += a.dt * 0.12 * k
    s.a -= a.dt * 0.08 * k
    s.b += a.dt * 0.05 * k
    s.lattice += a.dt * 0.04 * k
    this.wire.rotation.y = s.wire
    this.shellA.rotation.y = s.a
    this.shellB.rotation.set(s.b * 0.6, s.b, 0)
    this.lattice.rotation.set(s.lattice * 0.7, -s.lattice, 0)
    this.gyros.forEach((g, i) => {
      s.gyro[i] += a.dt * g.speed * k
      g.spin.rotation.z = s.gyro[i]
      g.tilt.rotation.y = g.tiltBase[1] + 0.35 * Math.sin(a.t * g.precession * 3 + i) // a slow precession about the tilt
    })
    // the heart beats: two soft pulses a few seconds apart, quicker when energised
    const beat = 0.5 + 0.5 * Math.sin(a.t * (1.2 + 0.8 * a.energy))
    this.heart.scale.setScalar(0.92 + 0.14 * beat + 0.25 * a.pulse)
  }

  dispose() {
    this.materials.forEach((m) => m.dispose())
    this.geometries.forEach((g) => g.dispose())
  }
}
