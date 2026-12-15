// The whole hologram: renderer, camera, the ring and core systems, the post-processing, and the pointer. The component that
// hosts it only gives it a canvas and a size, tells it when to draw, and disposes it at the end.
import * as THREE from 'three'
import { AnimationController } from './AnimationController'
import { BloomController } from './BloomController'
import { CentralCore } from './CentralCore'
import { DataPulseSystem } from './DataPulseSystem'
import { HolographicGrid } from './HolographicGrid'
import { InnerRingSystem } from './InnerRingSystem'
import { OrbitalSystem } from './OrbitalSystem'
import { OuterRingSystem } from './OuterRingSystem'
import { newShared } from './shaders'

const FOV = 32
/** The hologram (radius about 5.7) takes about 57% of the height, and never more than about 75% of the width (it started at 70% and 92%). */
const FILL_H = 0.57
const FILL_W = 0.75
const EXTENT = 5.7
/** The rings are drawn 10% smaller than their design radii, the orbits 5% (so they still clear the inner ring); the core keeps its size. */
const RING_SCALE = 0.9
const ORBIT_SCALE = 0.95

export class JarvisScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120)
  private root = new THREE.Group()
  private shared = newShared()
  private anim = new AnimationController(this.shared)
  private outer: OuterRingSystem
  private inner: InnerRingSystem
  private core: CentralCore
  private orbits: OrbitalSystem
  private grid: HolographicGrid
  private pulses: DataPulseSystem
  private bloom: BloomController
  private distance = 25
  private w: number
  private h: number
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  private tmp = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, w: number, h: number, ratio: number) {
    this.w = w
    this.h = h
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.renderer.setClearColor(0x000000, 1) // pure black behind the hologram
    this.scene.background = new THREE.Color(0x000000)

    const detail = w < 700 ? 0.5 : 1 // fewer of the finest marks on a small screen
    this.grid = new HolographicGrid(this.shared)
    this.outer = new OuterRingSystem(this.shared, detail)
    this.inner = new InnerRingSystem(this.shared, detail)
    this.core = new CentralCore(this.shared, detail)
    this.orbits = new OrbitalSystem(this.shared)
    this.pulses = new DataPulseSystem(this.shared, detail)
    for (const g of [this.grid.group, this.pulses.group, this.outer.group, this.inner.group]) g.scale.setScalar(RING_SCALE)
    this.orbits.group.scale.setScalar(ORBIT_SCALE)
    this.root.add(this.grid.group, this.pulses.group, this.outer.group, this.inner.group, this.orbits.group, this.core.group)
    this.scene.add(this.root)

    this.bloom = new BloomController(this.renderer, this.scene, this.camera, w, h, ratio)
    this.resize(w, h, ratio)
  }

  /** Fit the hologram to the canvas: the camera stands back far enough for its height and its width. */
  resize(w: number, h: number, ratio: number) {
    this.w = w
    this.h = h
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.bloom.setSize(w, h, ratio)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const t = Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    const forHeight = (2 * EXTENT) / FILL_H / (2 * t)
    const forWidth = (2 * EXTENT) / FILL_W / (2 * t * this.camera.aspect)
    this.distance = Math.max(forHeight, forWidth)
    this.shared.uPx.value = (h * ratio * 0.5) / t // pixels per world unit at distance 1, for the sizes of points
    this.placeCamera()
  }

  /** The pointer, from -1 to 1 across and down the canvas: the view leans a very little toward it. */
  setPointer(nx: number, ny: number) {
    this.pointer.tx = Math.max(-1, Math.min(1, nx))
    this.pointer.ty = Math.max(-1, Math.min(1, ny))
  }

  /** A click at (x, y) in the canvas's pixels: on the core it energises the hologram, or settles it again. */
  click(x: number, y: number) {
    this.tmp.set(0, 0, 0).project(this.camera)
    const cx = ((this.tmp.x + 1) / 2) * this.w
    const cy = ((1 - this.tmp.y) / 2) * this.h
    const t = Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    const coreRadius = (1.7 * (this.h / 2)) / (t * this.distance) // the core and its first shells, in pixels
    if (Math.hypot(x - cx, y - cy) < coreRadius) this.anim.toggle()
  }

  private placeCamera() {
    const p = this.pointer
    this.camera.position.set(p.x * 0.35, p.y * 0.25, this.distance)
    this.camera.lookAt(0, 0, 0)
    this.root.rotation.y = p.x * 0.05
    this.root.rotation.x = -p.y * 0.04
  }

  /** Advance by dt seconds and draw. */
  frame(dt: number) {
    const k = 1 - Math.exp(-dt * 2.2)
    this.pointer.x += (this.pointer.tx - this.pointer.x) * k
    this.pointer.y += (this.pointer.ty - this.pointer.y) * k
    this.placeCamera()
    this.anim.update(dt)
    const a = this.anim
    this.grid.update(a)
    this.pulses.update(a)
    this.outer.update(a)
    this.inner.update(a)
    this.orbits.update(a)
    this.core.update(a)
    this.bloom.setLevel(a.energy, a.pulse)
    this.bloom.render(dt)
  }

  dispose() {
    this.grid.dispose()
    this.pulses.dispose()
    this.outer.dispose()
    this.inner.dispose()
    this.orbits.dispose()
    this.core.dispose()
    this.bloom.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
