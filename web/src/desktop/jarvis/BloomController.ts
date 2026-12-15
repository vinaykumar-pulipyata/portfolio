// Post-processing: the scene is rendered to a float target, a restrained bloom lifts its fine lines into a soft glow, and the
// output pass converts to the screen's colour space. The geometry itself stays crisp: the bloom only adds a halo.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

const BASE = { strength: 1.0, radius: 0.35, threshold: 0.12 }

export class BloomController {
  private composer: EffectComposer
  private bloom: UnrealBloomPass

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number, ratio: number) {
    this.composer = new EffectComposer(renderer)
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(w, h)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), BASE.strength, BASE.radius, BASE.threshold)
    this.composer.addPass(new RenderPass(scene, camera))
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
  }

  setSize(w: number, h: number, ratio: number) {
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(w, h)
  }

  /** A little more glow when the hologram is energised, and a flash of it with the click's pulse. */
  setLevel(energy: number, pulse: number) {
    this.bloom.strength = BASE.strength + 0.25 * energy + 0.45 * pulse
  }

  render(dt: number) {
    this.composer.render(dt)
  }

  dispose() {
    this.composer.dispose()
    this.bloom.dispose()
  }
}
