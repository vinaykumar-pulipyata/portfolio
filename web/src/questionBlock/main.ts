// A page that shows the question block: a scene, a camera, a renderer, the block slowly turning and bobbing, lights, and
// OrbitControls so it can be turned by hand. Open /question-block.html (npm run dev) to see it.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createLights, createQuestionBlock, disposeQuestionBlock } from './questionBlock'

function createScene(): THREE.Scene {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#5c94fc') // the sky blue of the original game
  return scene
}

/** Looks at the block from slightly above and to the side, so the front and two other faces show. */
function createCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(35, aspect, 0.1, 100)
  camera.position.set(2.6, 1.9, 3.6)
  camera.lookAt(0, 0, 0)
  return camera
}

function createRenderer(container: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping // the colours of the texture reach the screen as drawn
  container.appendChild(renderer.domElement)
  return renderer
}

function start() {
  const container = document.getElementById('app') as HTMLElement
  const scene = createScene()
  const renderer = createRenderer(container)
  const camera = createCamera(container.clientWidth / container.clientHeight)
  const block = createQuestionBlock(1.4)
  scene.add(block, ...createLights())

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minDistance = 2
  controls.maxDistance = 9

  const resize = () => {
    renderer.setSize(container.clientWidth, container.clientHeight)
    camera.aspect = container.clientWidth / container.clientHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)

  const clock = new THREE.Clock()
  const animate = () => {
    requestAnimationFrame(animate)
    const t = clock.getElapsedTime()
    block.rotation.y = t * 0.45 // slowly around its vertical axis
    block.position.y = Math.sin(t * 1.4) * 0.06 // and a very small float
    controls.update()
    renderer.render(scene, camera)
  }
  animate()

  import.meta.hot?.dispose(() => {
    window.removeEventListener('resize', resize)
    disposeQuestionBlock(block)
    renderer.dispose()
  })
}

start()
