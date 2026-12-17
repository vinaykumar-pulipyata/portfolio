import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { canvas, seeded } from '../shared/canvas'
import { lathe } from '../shared/lathe'
import { playSip } from '../shared/sound'

// A cork coaster with a white ceramic mug of coffee on it, steam rising. Click the mug and it lifts to you, tips and
// you take a sip (the coffee goes down a little), then it goes back. About 8 cm across, 9 cm tall (1 unit = 100 mm).
const MUG_R = 0.4
const MUG_H = 0.9
const REST = new THREE.Vector3(2.7, 0.042, 0.95) // on the coaster, well clear of the laptop and the plants, toward the front of the desk
const REST_YAW = 0.5 // the handle turned toward the front right
const COAST_R = 0.55

// the drink, in seconds
const LIFT = 0.9
const SIP_AT = 1.5
const HOLD_END = 2.5
const TOTAL = 3.4
const STEAM_N = 30

/** The steam is only to look at: clicks pass through it. (Points are hit within a radius of a whole unit by default, which made the mug catch clicks meant for the plants.) */
const noHit = () => null

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Cork: warm tan with a dark speckle. */
function corkTexture(): THREE.CanvasTexture {
  const c = canvas(128, 128)
  const ctx = c.getContext('2d')!
  const rand = seeded(29)
  ctx.fillStyle = '#b98a58'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 700; i++) {
    const v = rand()
    ctx.fillStyle = v < 0.5 ? `rgba(80,48,24,${0.15 + rand() * 0.3})` : `rgba(230,190,140,${0.12 + rand() * 0.25})`
    ctx.fillRect(rand() * 128, rand() * 128, 1 + rand() * 3, 1 + rand() * 2.5)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** A soft round puff for the steam. */
const STEAM_VERTEX = /* glsl */ `
attribute float aAge;
attribute float aSize;
uniform float uScale;
varying float vAge;
void main() {
  vAge = aAge;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (0.35 + aAge * 1.3) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
const STEAM_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uIntensity;
varying float vAge;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float soft = smoothstep(0.5, 0.0, d);
  float life = smoothstep(0.0, 0.18, vAge) * (1.0 - smoothstep(0.55, 1.0, vAge));
  gl_FragColor = vec4(vec3(0.96, 0.96, 1.0), soft * soft * life * 0.34 * uIntensity);
}
`

function makeStuff(env: THREE.Texture) {
  const cork = corkTexture()
  const rand = seeded(5)
  const age = new Float32Array(STEAM_N)
  const size = new Float32Array(STEAM_N)
  const seed = new Float32Array(STEAM_N * 3)
  for (let i = 0; i < STEAM_N; i++) {
    age[i] = i / STEAM_N
    size[i] = 0.16 + rand() * 0.1
    seed[i * 3] = rand() * Math.PI * 2 // where on the surface it starts and which way it drifts
    seed[i * 3 + 1] = 0.04 + rand() * 0.2
    seed[i * 3 + 2] = 0.6 + rand() * 0.8
  }
  const steamGeo = new THREE.BufferGeometry()
  steamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEAM_N * 3), 3))
  steamGeo.setAttribute('aAge', new THREE.BufferAttribute(age, 1))
  steamGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  return {
    cork,
    seed,
    steamGeo,
    mug: lathe([[0, 0], [0.34, 0], [0.39, 0.035], [MUG_R, 0.1], [MUG_R + 0.005, MUG_H - 0.02], [MUG_R - 0.005, MUG_H], [MUG_R - 0.045, MUG_H - 0.01], [MUG_R - 0.05, 0.14], [0, 0.12]], 56),
    handle: new THREE.TorusGeometry(0.17, 0.04, 14, 28, Math.PI),
    coffee: new THREE.CircleGeometry(MUG_R - 0.052, 40),
    coaster: lathe([[0, 0], [COAST_R - 0.03, 0], [COAST_R, 0.01], [COAST_R, 0.03], [COAST_R - 0.03, 0.04], [0, 0.04]], 64),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#f1efe9', roughness: 0.22, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.9 }),
    coffeeMat: new THREE.MeshPhysicalMaterial({ color: '#2a1608', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.2 }),
    corkMat: new THREE.MeshStandardMaterial({ map: cork, roughness: 0.95, metalness: 0 }),
    steamMat: new THREE.ShaderMaterial({
      vertexShader: STEAM_VERTEX,
      fragmentShader: STEAM_FRAGMENT,
      uniforms: { uScale: { value: 600 }, uIntensity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  }
}
type Stuff = ReturnType<typeof makeStuff>

/** Where the mug is and how it is turned `t` seconds into a sip: up to the visitor, tipped, back. Fills `pos` and `quat`. */
const T = { view: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), down: new THREE.Vector3(), mouth: new THREE.Vector3(), q0: new THREE.Quaternion(), qt: new THREE.Quaternion(), e: new THREE.Euler() }
function sipPose(t: number, camera: THREE.Camera, restQuat: THREE.Quaternion, pos: THREE.Vector3, quat: THREE.Quaternion) {
  const { view, fwd, right, down, mouth, q0, qt, e } = T
  camera.getWorldDirection(view)
  fwd.copy(view)
  fwd.y = 0
  fwd.normalize()
  right.set(-fwd.z, 0, fwd.x) // the camera's right, level
  down.set(0, -1, 0)
  mouth.copy(camera.position).addScaledVector(view, 2.0).addScaledVector(down, MUG_H / 2 + 0.1) // along the line of sight, a little below the middle, so the whole mug is in view
  const u = smooth(0, LIFT, t) * (1 - smooth(HOLD_END + 0.1, TOTAL, t)) // 0 on the coaster, 1 at the mouth
  pos.lerpVectors(REST, mouth, u)
  pos.y += 0.3 * Math.sin(Math.PI * u) // an arc, not a straight line
  const tilt = 0.95 * smooth(LIFT, SIP_AT, t) * (1 - smooth(SIP_AT + 0.4, HOLD_END, t)) // tips toward you for the sip
  e.set(0, Math.atan2(-right.z, right.x), 0)
  q0.setFromEuler(e) // the handle to the camera's right
  qt.setFromAxisAngle(right, tilt)
  quat.copy(qt).multiply(q0)
  quat.slerp(restQuat, 1 - u) // blend from the resting turn on the coaster to the held turn
}

/** Switch the steam off (a plain function: it changes the material's uniforms). */
function silenceSteam(s: ReturnType<typeof makeStuff>) {
  s.steamMat.uniforms.uIntensity.value = 0
}

/** Move the steam (a plain function: it runs every frame and mutates the buffers). */
function stepSteam(s: Stuff, dt: number, level: number, scale: number, intensity: number, clock: number) {
  const age = s.steamGeo.attributes.aAge as THREE.BufferAttribute
  const pos = s.steamGeo.attributes.position as THREE.BufferAttribute
  const top = 0.12 + 0.68 * level + 0.02
  for (let i = 0; i < STEAM_N; i++) {
    let a = age.getX(i) + dt / 2.8
    if (a > 1) a -= 1
    age.setX(i, a)
    const ang = s.seed[i * 3]
    const r = s.seed[i * 3 + 1]
    const drift = s.seed[i * 3 + 2]
    pos.setXYZ(i, Math.cos(ang) * r + Math.sin(clock * 0.9 + ang * 3) * 0.05 * a * drift, top + a * 0.95, Math.sin(ang) * r + Math.cos(clock * 0.7 + ang * 2) * 0.05 * a * drift)
  }
  age.needsUpdate = true
  pos.needsUpdate = true
  s.steamMat.uniforms.uScale.value = scale
  s.steamMat.uniforms.uIntensity.value = intensity
}

export default function CoffeeCup({ env }: { env: THREE.Texture }) {
  const root = useRef<THREE.Group>(null)
  const coffee = useRef<THREE.Mesh>(null)
  const stuff = useMemo(() => makeStuff(env), [env])
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const restQuat = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, REST_YAW, 0)), [])
  const sip = useRef({ start: -1, sipped: false, level: 1 }) // start: -1 resting, -2 a click is waiting for the next frame, otherwise when the sip began
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }), [])
  useEffect(() => () => {
    stuff.cork.dispose()
    Object.values(stuff).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [stuff])

  useFrame((state, dt) => {
    const g = root.current
    if (!g) return
    const s = sip.current
    let level = s.level
    if (s.start === -2) s.start = state.clock.elapsedTime // a click asked for a sip: it starts now
    if (s.start >= 0) {
      const t = state.clock.elapsedTime - s.start
      if (t >= TOTAL) {
        s.start = -1
        s.sipped = false
        g.position.copy(REST)
        g.quaternion.copy(restQuat)
      } else {
        sipPose(t, state.camera, restQuat, tmp.pos, tmp.quat)
        g.position.copy(tmp.pos)
        g.quaternion.copy(tmp.quat)
        if (t >= SIP_AT && !s.sipped) {
          s.sipped = true
          s.level = s.level - 0.2 < 0.25 ? 1 : s.level - 0.2 // a sip: the coffee goes down (and is topped up once nearly gone)
          playSip()
        }
        level = s.level
      }
    }
    if (coffee.current) coffee.current.position.y = 0.12 + 0.68 * level
    const fov = (state.camera as THREE.PerspectiveCamera).fov
    // with reduced motion the steam is left out: it is a loop that never ends, and it is only for looking at
    if (reduced) silenceSteam(stuff)
    else stepSteam(stuff, Math.min(dt, 0.1), level, state.size.height / (2 * Math.tan((fov * Math.PI) / 360)), 1, state.clock.elapsedTime)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (sip.current.start === -1) sip.current.start = -2 // ask for a sip (not while one is going on)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <>
      <mesh name="Coaster" geometry={stuff.coaster} material={stuff.corkMat} position={[REST.x, 0.003, REST.z]} receiveShadow castShadow />
      <group ref={root} name="CoffeeCup" position={REST} quaternion={restQuat} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
        <mesh geometry={stuff.mug} material={stuff.ceramic} castShadow receiveShadow />
        <mesh geometry={stuff.handle} material={stuff.ceramic} position={[MUG_R + 0.0, MUG_H * 0.52, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow />
        <mesh ref={coffee} geometry={stuff.coffee} material={stuff.coffeeMat} position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        <points geometry={stuff.steamGeo} material={stuff.steamMat} frustumCulled={false} renderOrder={5} raycast={noHit} />
      </group>
    </>
  )
}
