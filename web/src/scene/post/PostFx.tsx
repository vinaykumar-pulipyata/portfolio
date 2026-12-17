import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

// A restrained finishing pass for the room: a light bloom on what is really brighter than white (the lamp, the lit glass), the
// tone mapping and colour conversion the renderer would have done itself, and a very fine film grain. Nothing else: no depth of
// field and no ambient occlusion pass, which cost a lot for little on a lit desk this close to the camera.
//
// It takes over the render (a useFrame with a priority above 0 turns R3F's own render off), so there is still one loop. If the
// frame rate stays low it switches itself off for good and the scene is drawn directly, as before. `?post=off` skips it, for A/B shots.

/** Fine grain after the colour conversion, so it sits on the picture and not on the light. */
const GrainShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uAmount: { value: 0.018 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAmount; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float n = hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
      float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb += n * uAmount * (1.0 - 0.6 * luma); // a little less in the highlights
      gl_FragColor = c;
    }`,
}

const BLOOM = { strength: 0.14, radius: 0.5, threshold: 1.5 }
const SLOW = 1 / 30 // below about 30 fps for a while: give up the post pass

export default function PostFx() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const off = new URLSearchParams(window.location.search).get('post') === 'off'

  const rig = useRig(gl, scene, camera, off)

  useEffect(() => {
    rig?.composer.setPixelRatio(gl.getPixelRatio())
    rig?.composer.setSize(size.width, size.height)
  }, [rig, gl, size.width, size.height])

  const setDpr = useThree((s) => s.setDpr)
  useFrame((_, dt) => step(rig, dt, gl, scene, camera, setDpr), 1)

  return null
}

/** One frame (a plain function: it runs every frame and changes the rig). */
function step(rig: Rig | null, dt: number, gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, setDpr: (dpr: number) => void) {
  if (!rig || !rig.on) {
    gl.render(scene, camera)
    return
  }
  // a slow average of the frame time; a long run of slow frames switches the pass off for good
  rig.avg += (dt - rig.avg) * 0.05
  rig.frames++
  rig.slow = rig.frames > 180 && rig.avg > SLOW ? rig.slow + 1 : 0
  if (rig.slow > 120) {
    // still slow: give up the pass, and draw the room at a lower pixel density too (one step down, once; it never flips back and forth)
    rig.on = false
    setDpr(Math.min(gl.getPixelRatio(), 1.25))
    gl.render(scene, camera)
    return
  }
  rig.grain.uniforms.uTime.value = rig.still ? 0 : performance.now() / 1000
  rig.composer.render(dt)
}

interface Rig {
  composer: EffectComposer
  grain: ShaderPass
  on: boolean
  still: boolean
  avg: number
  frames: number
  slow: number
}

function useRig(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, off: boolean): Rig | null {
  const rig = useMemo<Rig | null>(() => {
    if (off) return null
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM.strength, BLOOM.radius, BLOOM.threshold)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    const grain = new ShaderPass(GrainShader)
    composer.addPass(grain)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches // the grain holds still
    return { composer, grain, on: true, still, avg: 1 / 60, frames: 0, slow: 0 }
  }, [gl, scene, camera, off])

  useEffect(
    () => () => {
      rig?.composer.renderTarget1.dispose()
      rig?.composer.renderTarget2.dispose()
      rig?.composer.dispose()
    },
    [rig],
  )
  return rig
}
