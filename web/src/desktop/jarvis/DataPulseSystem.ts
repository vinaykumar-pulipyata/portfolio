// Things that travel through the structure: pulses of light running out and in along the spokes of the grid, two soft angular
// beams that sweep through the rings now and then, and the shock ring that goes out when the core is clicked.
import * as THREE from 'three'
import { deg } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { SPOKE_FROM, SPOKE_TO, SPOKES } from './HolographicGrid'
import { beamMaterial, pulseMaterial, shockMaterial, type Shared } from './shaders'

export class DataPulseSystem {
  readonly group = new THREE.Group()
  private beams: THREE.ShaderMaterial[] = []
  private shock: THREE.Mesh
  private shockMat: THREE.ShaderMaterial
  private materials: THREE.Material[] = []
  private geometries: THREE.BufferGeometry[] = []

  constructor(shared: Shared, detail: number) {
    const mat = <T extends THREE.Material>(m: T): T => (this.materials.push(m), m)
    const geo = <T extends THREE.BufferGeometry>(g: T): T => (this.geometries.push(g), g)

    // pulses: three on each spoke, at spaced phases and slightly different speeds, alternate spokes running the other way
    const per = detail < 1 ? 2 : 3
    const n = SPOKES * per
    const angle = new Float32Array(n)
    const phase = new Float32Array(n)
    const speed = new Float32Array(n)
    const dir = new Float32Array(n)
    for (let i = 0; i < SPOKES; i++) {
      for (let j = 0; j < per; j++) {
        const k = i * per + j
        angle[k] = deg(i * (360 / SPOKES) + 15)
        phase[k] = (j / per + i * 0.137) % 1
        speed[k] = 0.075 + 0.02 * ((i + j) % 3)
        dir[k] = i % 2 ? 1 : -1
      }
    }
    const g = geo(new THREE.BufferGeometry())
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aAngle', new THREE.Float32BufferAttribute(angle, 1))
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1))
    g.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speed, 1))
    g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 1))
    const pulses = new THREE.Points(g, mat(pulseMaterial(shared, PALETTE.highlight, SPOKE_FROM, SPOKE_TO)))
    pulses.frustumCulled = false
    pulses.position.z = -1.45
    this.group.add(pulses)

    // two beams: soft wedges with a bright leading edge and a fading tail, between the core's shell and the technical ring
    const disc = geo(new THREE.CircleGeometry(4.9, 96))
    for (let i = 0; i < 2; i++) {
      const m = mat(beamMaterial(shared, i ? PALETTE.secondary : PALETTE.primary, 1.0, 4.9))
      const mesh = new THREE.Mesh(disc, m)
      mesh.position.z = -0.9 + i * 0.05
      this.beams.push(m)
      this.group.add(mesh)
    }

    // the shock ring (a unit annulus, scaled up as it travels)
    this.shockMat = mat(shockMaterial(PALETTE.highlight))
    this.shock = new THREE.Mesh(geo(new THREE.RingGeometry(0.93, 1, 128)), this.shockMat)
    this.shock.visible = false
    this.group.add(this.shock)
  }

  update(a: Anim) {
    this.beams.forEach((m, i) => {
      m.uniforms.uAngle.value = a.beams[i].angle
      m.uniforms.uAlpha.value = a.beams[i].alpha
    })
    this.shock.visible = a.shock >= 0
    if (a.shock >= 0) {
      const e = 1 - Math.pow(1 - a.shock, 3) // fast at first, easing out
      this.shock.scale.setScalar(0.9 + 5.0 * e)
      this.shockMat.uniforms.uAlpha.value = Math.pow(1 - a.shock, 1.5) * 0.9
    }
  }

  dispose() {
    this.materials.forEach((m) => m.dispose())
    this.geometries.forEach((g) => g.dispose())
  }
}
