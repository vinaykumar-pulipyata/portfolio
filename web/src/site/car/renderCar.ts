import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildCar } from './buildCar'

/**
 * Photographs the car once, from straight above (an orthographic camera looking down, so there is no perspective at all), on a transparent background with its
 * shadow on the ground, and hands back the picture as a PNG. The renderer is then thrown away: the page keeps an image, not a second WebGL context.
 * `facing` is which way the nose points on the picture.
 */
export function renderCarImage({ width = 336, height = 616, facing = 'down' }: { width?: number; height?: number; facing?: 'up' | 'down' } = {}): string | null {
  const canvas = document.createElement('canvas')
  let renderer: THREE.WebGLRenderer | null = null
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  } catch {
    return null
  }
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.8

  // the studio: a soft key from above and in front of the car's left, a cool fill, and the ground that takes the shadow
  scene.add(new THREE.AmbientLight(0xffffff, 0.25))
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(-2.4, 10, 3)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.camera.left = -4
  key.shadow.camera.right = 4
  key.shadow.camera.top = 4
  key.shadow.camera.bottom = -4
  key.shadow.camera.near = 1
  key.shadow.camera.far = 20
  key.shadow.radius = 5
  key.shadow.bias = -0.0004
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xbfd6ff, 0.7)
  fill.position.set(3, 8, -4)
  scene.add(fill)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), new THREE.ShadowMaterial({ opacity: 0.5 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  // contact shadow: the dark that gathers under a car where it meets the ground (under the body, and darker still where each tyre sits), painted soft by stacking
  // translucent shapes; the cast shadow above is the long soft one
  const ao = document.createElement('canvas')
  ao.width = 256
  ao.height = 464
  const a = ao.getContext('2d')
  if (a) {
    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      a.beginPath()
      a.roundRect(x, y, w, h, r)
      a.fill()
    }
    for (let i = 14; i >= 0; i--) {
      a.fillStyle = `rgba(0,0,0,${0.035 + (14 - i) * 0.003})`
      rr(48 - i, 52 - i, 160 + 2 * i, 360 + 2 * i, 44 + i)
    }
    for (const y of [120 - 36, 336 - 40]) {
      for (const x of [128 - 70, 128 + 70]) {
        for (let i = 6; i >= 0; i--) {
          a.fillStyle = `rgba(0,0,0,${0.07 + (6 - i) * 0.02})`
          rr(x - 16 - i, y - i, 32 + 2 * i, 76 + 2 * i, 12 + i)
        }
      }
    }
  }
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ao), transparent: true, depthWrite: false }))
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.004
  scene.add(contact)

  const car = buildCar()
  scene.add(car)

  // straight down, nose to the top of the picture ('up') or to the bottom ('down'); the whole car, and a little air round it for its shadow
  const halfH = 2.78
  const halfW = (halfH * width) / height
  const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 40)
  camera.position.set(0, 15, 0)
  camera.up.set(0, 0, facing === 'up' ? -1 : 1)
  camera.lookAt(0, 0, 0)

  renderer.render(scene, camera)
  const url = canvas.toDataURL('image/png')

  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose()
  })
  room.dispose()
  pmrem.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  return url
}
