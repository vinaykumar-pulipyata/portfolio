// A very faint polar grid on a plane well behind the rings: concentric circles and spokes, turning almost imperceptibly.
// It gives the rings something to float in front of; its spokes are also the paths the data pulses run along.
import * as THREE from 'three'
import { deg, LineBuilder } from './geometry'
import { PALETTE } from './palette'
import { type Anim } from './AnimationController'
import { lineMaterial, type Shared } from './shaders'

export const SPOKES = 12
export const SPOKE_FROM = 0.95
export const SPOKE_TO = 4.4

export class HolographicGrid {
  readonly group = new THREE.Group()
  private material: THREE.ShaderMaterial
  private geometry: THREE.BufferGeometry

  constructor(shared: Shared) {
    this.group.position.z = -1.5
    const b = new LineBuilder()
    for (const r of [1, 1.8, 2.7, 3.3, 3.9, 4.5]) b.circle(r, 0.22)
    for (let i = 0; i < SPOKES; i++) b.radial(deg(i * (360 / SPOKES) + 15), SPOKE_FROM, SPOKE_TO, 0.3, 0.1)
    this.geometry = b.build()
    this.material = lineMaterial(shared, { color: PALETTE.dim, opacity: 0.55, scan: 0.5, tail: 1.2 })
    this.group.add(new THREE.LineSegments(this.geometry, this.material))
  }

  update(a: Anim) {
    this.group.rotation.z = a.t * 0.012
    this.material.uniforms.uScan.value = a.t * 0.35
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
