import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type RootState } from '@react-three/fiber'
import * as THREE from 'three'
import type { CurtainState } from './curtainState'
import { lightingAt, skyAt } from './sky'
import { WALL_X, WIN_BOTTOM, WIN_TOP, WIN_Z } from './wallConst'

// A few specks of dust hanging in the air, visible where the light from the window falls (a shaft from the window along the sun's or the
// moon's direction) and only faintly elsewhere. One Points object, drawn in one call; the drifting is done on the GPU from a time uniform, so
// no JavaScript runs per speck. They go dark with the curtains closed (no light comes in), and hold still when the visitor prefers reduced motion.

const COUNT = 220
const BOX = { x0: -7, x1: 8, y0: -3, y1: 11, z0: -2.4, z1: 12 } // the air in front of the desk and out toward the window
const WINDOW_CENTRE = new THREE.Vector3(WALL_X, (WIN_BOTTOM + WIN_TOP) / 2, WIN_Z)

const VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPx;
  uniform vec3 uAxis;     // unit vector from the room toward the light
  uniform vec3 uOrigin;   // the middle of the window
  uniform float uLight;   // how much light comes in, 0 to 1
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime;
    p += vec3(sin(t * 0.07 * (0.6 + aSeed.x) + aSeed.y * 6.283), 0.6 * sin(t * 0.05 * (0.6 + aSeed.z) + aSeed.x * 6.283), cos(t * 0.06 * (0.6 + aSeed.y) + aSeed.z * 6.283)) * 0.55;
    // distance from the shaft of light through the window
    vec3 d = p - uOrigin;
    float along = dot(d, uAxis);
    float dist = length(d - uAxis * along);
    float beam = exp(-dist * dist / (2.0 * 1.7 * 1.7));
    float twinkle = 0.75 + 0.25 * sin(t * (0.3 + aSeed.w) + aSeed.x * 40.0);
    vAlpha = (0.22 + 0.78 * beam) * uLight * twinkle * (0.35 + 0.65 * aSeed.w);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uPx * (0.5 + aSeed.w) / -mv.z, 1.5, 3.5);
  }
`
const FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float soft = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(1.0, 0.94, 0.82, soft * soft * vAlpha * 0.5);
  }
`

/** One frame (a plain function: it runs every frame and changes the material's uniforms). */
function tick(material: THREE.ShaderMaterial, still: boolean, state: RootState, open: number, last: { current: number }, lightBase: { current: number }) {
  const u = material.uniforms
  u.uTime.value = still ? 0 : state.clock.elapsedTime
  u.uPx.value = 60 * state.gl.getPixelRatio() * (state.size.height / 900)
  const slot = Math.floor(Date.now() / 20000) // the light moves slowly: look at the sky every 20 s
  if (slot !== last.current) {
    last.current = slot
    const l = lightingAt(skyAt(new Date()))
    u.uAxis.value.set(l.sunDir[0], l.sunDir[1], l.sunDir[2]).normalize()
    lightBase.current = Math.min(1, l.sunI / 3.4)
  }
  u.uLight.value = lightBase.current * (0.04 + 0.96 * open) // closed curtains keep the light out
}

export default function DustMotes({ curtains }: { curtains: RefObject<CurtainState> }) {
  const last = useRef(-1)
  const lightBase = useRef(0.5)
  const stuff = useMemo(() => {
    const pos = new Float32Array(COUNT * 3)
    const seed = new Float32Array(COUNT * 4)
    // a fixed pseudo-random spread, so every visit starts from the same air
    let s = 12345
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
    for (let i = 0; i < COUNT; i++) {
      pos.set([BOX.x0 + rnd() * (BOX.x1 - BOX.x0), BOX.y0 + rnd() * (BOX.y1 - BOX.y0), BOX.z0 + rnd() * (BOX.z1 - BOX.z0)], i * 3)
      seed.set([rnd(), rnd(), rnd(), rnd()], i * 4)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPx: { value: 90 },
        uAxis: { value: new THREE.Vector3(1, 0.4, 0) },
        uOrigin: { value: WINDOW_CENTRE.clone() },
        uLight: { value: 0 },
      },
    })
    return { geometry, material, still }
  }, [])
  useEffect(
    () => () => {
      stuff.geometry.dispose()
      stuff.material.dispose()
    },
    [stuff],
  )

  useFrame((state) => tick(stuff.material, stuff.still, state, curtains.current.value, last, lightBase))

  return <points name="DustMotes" geometry={stuff.geometry} material={stuff.material} frustumCulled={false} renderOrder={3} />
}
