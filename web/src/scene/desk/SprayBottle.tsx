import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { lathe } from '../shared/lathe'
import { playSpray } from '../shared/sound'
import { SETUP_Z } from '../room/wallConst'
import { SNAKE_AT, SUCC_AT } from './layout'

// A plant sprayer that hangs on the wall behind the plants. Click it: it lifts off its hook, floats over to the snake
// plant and mists it twice, floats over to the small succulent and mists that twice, then flies back to its hook.
// Each squeeze has a hiss; the leaves then glisten for a while (`wet`, shared with the plants). About 17 cm tall.
const PIVOT = new THREE.Vector3(3.65, 4.6, -2.64) // the hook's tip, on the back wall (z = -3), high and left of the plants so the sprayer is in plain view
const LOOP_TOP = 1.95 // the cord loop on the bottle's neck reaches this high (local), so it hangs by the hook
const R = 0.3
const NOZZLE = new THREE.Vector3(0, 1.7, 0.56) // local to the bottle, where the mist leaves
const SNAKE = new THREE.Vector3(SNAKE_AT[0], 1.2, SNAKE_AT[2] + SETUP_Z) // the middle of the snake plant's leaves
const SUCC = new THREE.Vector3(SUCC_AT[0], 0.7, SUCC_AT[2] + SETUP_Z) // the succulent
// where the nozzle floats while it sprays each plant: always on their right, above them, facing left; the bottle stays nearly upright
const SPRAY_PITCH = 0.3 // radians the nozzle points down while spraying
const HOVER_SNAKE = SNAKE.clone().add(new THREE.Vector3(0.5, 0.9, 0.55)) // measured from each plant, so the sprayer follows them if they move
const HOVER_SUCC = SUCC.clone().add(new THREE.Vector3(0.6, 0.8, 0.6))
// the timeline, in seconds: fly out, spray the snake plant twice, move on, spray the succulent twice, fly home
const FLY_OUT = 0.9
const MOVE = [2.5, 3.3] as const
const FLY_HOME = [5.0, 6.0] as const
const PUMPS: { t: number; at: THREE.Vector3 }[] = [
  { t: 1.1, at: SNAKE },
  { t: 1.7, at: SNAKE },
  { t: 3.55, at: SUCC },
  { t: 4.15, at: SUCC },
]
const SQUEEZE = 0.28
const TOTAL = FLY_HOME[1]
const MIST_N = 120

/** The mist is only to look at: clicks pass through it. */
const noHit = () => null

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const MIST_VERTEX = /* glsl */ `
attribute float aAge;
attribute float aSize;
uniform float uScale;
varying float vAge;
void main() {
  vAge = aAge;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aAge >= 1.0 ? 0.0 : aSize * (0.5 + aAge) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
const MIST_FRAGMENT = /* glsl */ `
precision highp float;
varying float vAge;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float soft = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(vec3(0.82, 0.92, 1.0), soft * (1.0 - vAge) * 0.5);
}
`

function makeStuff(env: THREE.Texture) {
  const age = new Float32Array(MIST_N).fill(2)
  const size = new Float32Array(MIST_N).fill(0.08)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MIST_N * 3), 3))
  geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  return {
    mistGeo: geo,
    vel: new Float32Array(MIST_N * 3),
    life: new Float32Array(MIST_N).fill(1),
    bottle: lathe([[0, 0.02], [R - 0.05, 0.02], [R, 0.08], [R + 0.005, 0.2], [R + 0.005, 1.0], [R - 0.02, 1.2], [0.15, 1.34], [0.13, 1.42], [0.12, 1.42], [0.12, 1.36], [R - 0.05, 1.17], [R - 0.045, 0.99], [R - 0.045, 0.2], [R - 0.06, 0.11], [0, 0.1]], 40),
    water: lathe([[0, 0.12], [R - 0.07, 0.12], [R - 0.047, 0.2], [R - 0.047, 0.82], [0, 0.82]], 40),
    collar: new THREE.CylinderGeometry(0.17, 0.17, 0.12, 24),
    stem: new THREE.CylinderGeometry(0.075, 0.09, 0.2, 20),
    head: new THREE.BoxGeometry(0.2, 0.18, 0.62),
    nozzle: new THREE.CylinderGeometry(0.05, 0.075, 0.18, 16),
    trigger: new THREE.BoxGeometry(0.09, 0.3, 0.07),
    plate: new THREE.BoxGeometry(0.34, 0.34, 0.04),
    arm: new THREE.CylinderGeometry(0.03, 0.03, 0.36, 12),
    tipBall: new THREE.SphereGeometry(0.055, 14, 10),
    loop: new THREE.TorusGeometry(0.13, 0.013, 8, 24),
    cordMat: new THREE.MeshStandardMaterial({ color: '#3b3b3f', roughness: 0.8 }),
    hookMat: new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.35, metalness: 0.85, envMap: env, envMapIntensity: 0.9 }),
    plastic: new THREE.MeshPhysicalMaterial({ color: '#cfe6f0', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false, envMap: env, envMapIntensity: 1.5 }),
    waterMat: new THREE.MeshPhysicalMaterial({ color: '#7fc4e8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, envMap: env, envMapIntensity: 1 }),
    white: new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: 0.38, metalness: 0, envMap: env, envMapIntensity: 0.6 }),
    green: new THREE.MeshStandardMaterial({ color: '#2f8f5a', roughness: 0.45, metalness: 0, envMap: env, envMapIntensity: 0.6 }),
    mistMat: new THREE.ShaderMaterial({ vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false, toneMapped: false }),
  }
}
type Stuff = ReturnType<typeof makeStuff>

const V = { nozzle: new THREE.Vector3(), aim: new THREE.Vector3(), dir: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler() }

/** Throw a puff of mist from the nozzle, toward the plants, with some spread; recycles the oldest slot. */
function emit(s: Stuff, slot: number, origin: THREE.Vector3, dir: THREE.Vector3, reach: number) {
  const pos = s.mistGeo.attributes.position as THREE.BufferAttribute
  const age = s.mistGeo.attributes.aAge as THREE.BufferAttribute
  const size = s.mistGeo.attributes.aSize as THREE.BufferAttribute
  const speed = reach * 2.6 * (0.92 + Math.random() * 0.16) // the drag stops the mist about `reach` away, which is the plant
  pos.setXYZ(slot, origin.x, origin.y, origin.z)
  s.vel[slot * 3] = (dir.x + (Math.random() - 0.5) * 0.28) * speed
  s.vel[slot * 3 + 1] = (dir.y + (Math.random() - 0.5) * 0.28) * speed
  s.vel[slot * 3 + 2] = (dir.z + (Math.random() - 0.5) * 0.28) * speed
  s.life[slot] = 0.8 + Math.random() * 0.5
  age.setX(slot, 0)
  size.setX(slot, 0.05 + Math.random() * 0.07)
}

/** Move the mist: it flies, slows and sinks, and fades (a plain function: it runs every frame and mutates the buffers). */
function stepMist(s: Stuff, dt: number) {
  const pos = s.mistGeo.attributes.position as THREE.BufferAttribute
  const age = s.mistGeo.attributes.aAge as THREE.BufferAttribute
  for (let i = 0; i < MIST_N; i++) {
    const a = age.getX(i)
    if (a >= 1) continue
    age.setX(i, a + dt / s.life[i])
    const drag = Math.max(0, 1 - 2.2 * dt)
    s.vel[i * 3] *= drag
    s.vel[i * 3 + 1] = s.vel[i * 3 + 1] * drag - 1.6 * dt
    s.vel[i * 3 + 2] *= drag
    pos.setXYZ(i, pos.getX(i) + s.vel[i * 3] * dt, pos.getY(i) + s.vel[i * 3 + 1] * dt, pos.getZ(i) + s.vel[i * 3 + 2] * dt)
  }
  age.needsUpdate = true
  pos.needsUpdate = true
}

/** Wet the plants, dry them a little each frame, and size the mist's points to the screen (plain functions: they mutate shared objects). */
const wetten = (wet: RefObject<number>) => {
  wet.current = 1
}
const dry = (wet: RefObject<number>, dt: number) => {
  wet.current = Math.max(0, wet.current - dt / 9)
}
const scaleMist = (s: Stuff, scale: number) => {
  s.mistMat.uniforms.uScale.value = scale
}

/** A bottle pose: where it is and how it is turned. */
interface Pose {
  pos: THREE.Vector3
  quat: THREE.Quaternion
}

/** The pose that puts the nozzle at `nozzle`, turned toward `target` and tipped down by a fixed amount, so the bottle stays nearly upright. */
function aimedPose(nozzle: THREE.Vector3, target: THREE.Vector3): Pose {
  const h = target.clone().sub(nozzle)
  h.y = 0
  h.normalize()
  const z = new THREE.Vector3(h.x * Math.cos(SPRAY_PITCH), -Math.sin(SPRAY_PITCH), h.z * Math.cos(SPRAY_PITCH)).normalize()
  const y = new THREE.Vector3(0, 1, 0).addScaledVector(z, -z.y).normalize() // as upright as it can be while the nozzle points along z
  const x = new THREE.Vector3().crossVectors(y, z)
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  return { pos: nozzle.clone().sub(NOZZLE.clone().applyQuaternion(quat)), quat }
}


/** Fly from one pose to another along a gentle arc, with a little drift in the air (a plain function: it mutates `out`). */
function fly(from: Pose, to: Pose, u: number, time: number, out: Pose) {
  out.pos.lerpVectors(from.pos, to.pos, u)
  out.pos.y += 0.35 * Math.sin(Math.PI * u)
  out.quat.copy(from.quat).slerp(to.quat, u)
  out.pos.y += 0.02 * Math.sin(time * 3.1) * (u > 0.02 && u < 0.98 ? 1 : 0)
}

/** Ease how far the view follows the sprayer (a plain function: it mutates a shared ref). */
const follow = (ref: RefObject<number>, active: boolean, dt: number) => {
  ref.current += ((active ? 1 : 0) - ref.current) * (1 - Math.exp(-dt * 2.5))
}

export default function SprayBottle({ env, wet, view }: { env: THREE.Texture; wet: RefObject<number>; view: RefObject<number> }) {
  const body = useRef<THREE.Group>(null)
  const nozzle = useRef<THREE.Object3D>(null)
  const trigger = useRef<THREE.Mesh>(null)
  const stuff = useMemo(() => makeStuff(env), [env])
  const poses = useMemo(
    () => ({
      rest: { pos: new THREE.Vector3(PIVOT.x, PIVOT.y - LOOP_TOP, PIVOT.z), quat: new THREE.Quaternion() },
      snake: aimedPose(HOVER_SNAKE, SNAKE),
      succ: aimedPose(HOVER_SUCC, SUCC),
      now: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() },
    }),
    [],
  )
  const run = useRef({ start: -1, pumped: 0, slot: 0, emitUntil: 0, aim: SNAKE }) // start: -1 resting, -2 click waiting, else when it began
  useEffect(() => () => {
    Object.values(stuff).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [stuff])

  useFrame((state, dt) => {
    const g = body.current
    if (!g) return
    const r = run.current
    const now = state.clock.elapsedTime
    if (r.start === -2) {
      r.start = now
      r.pumped = 0
    }
    let squeeze = 0
    if (r.start >= 0) {
      const t = now - r.start
      if (t >= TOTAL) {
        r.start = -1
        g.position.copy(poses.rest.pos)
        g.quaternion.copy(poses.rest.quat)
      } else {
        if (t < MOVE[0]) fly(poses.rest, poses.snake, smooth(0, FLY_OUT, t), now, poses.now) // off the hook, to the snake plant
        else if (t < FLY_HOME[0]) fly(poses.snake, poses.succ, smooth(MOVE[0], MOVE[1], t), now, poses.now) // on to the succulent
        else fly(poses.succ, poses.rest, smooth(FLY_HOME[0], FLY_HOME[1], t), now, poses.now) // and home
        g.position.copy(poses.now.pos)
        g.quaternion.copy(poses.now.quat)
        for (let i = 0; i < PUMPS.length; i++) {
          if (t >= PUMPS[i].t && r.pumped === i) {
            r.pumped = i + 1
            r.emitUntil = now + 0.34
            r.aim = PUMPS[i].at
            playSpray()
            wetten(wet)
          }
          squeeze = Math.max(squeeze, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - PUMPS[i].t) / SQUEEZE))))
        }
      }
    }
    if (trigger.current) trigger.current.rotation.x = -0.45 * squeeze

    // the mist leaves the nozzle toward the plant being watered while a squeeze is going
    if (now < r.emitUntil && nozzle.current) {
      g.updateWorldMatrix(true, true)
      nozzle.current.getWorldPosition(V.nozzle)
      V.aim.copy(r.aim)
      V.aim.y += 0.22 // aim a touch high: the mist sinks on the way
      V.dir.copy(V.aim).sub(V.nozzle)
      const reach = r.aim.distanceTo(V.nozzle)
      V.dir.normalize()
      for (let k = 0; k < Math.ceil(dt * 360); k++) {
        emit(stuff, r.slot, V.nozzle, V.dir, reach)
        r.slot = (r.slot + 1) % MIST_N
      }
    }
    follow(view, r.start >= 0 || r.start === -2, dt)
    stepMist(stuff, Math.min(dt, 0.1))
    const fov = (state.camera as THREE.PerspectiveCamera).fov
    scaleMist(stuff, state.size.height / (2 * Math.tan((fov * Math.PI) / 360)))
    dry(wet, dt) // the leaves dry over about nine seconds
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (run.current.start === -1) run.current.start = -2
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <>
      {/* the wall plate and hook */}
      <mesh geometry={stuff.plate} material={stuff.hookMat} position={[PIVOT.x, PIVOT.y, -3 + 0.02]} />
      <mesh geometry={stuff.arm} material={stuff.hookMat} position={[PIVOT.x, PIVOT.y, (-3 + PIVOT.z) / 2]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={stuff.tipBall} material={stuff.hookMat} position={[PIVOT.x, PIVOT.y, PIVOT.z]} />
      {/* the bottle: it hangs from the hook by a cord loop on its neck and flies free when it is used */}
      <group ref={body} name="SprayBottle" position={poses.rest.pos} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
        <mesh geometry={stuff.bottle} material={stuff.plastic} renderOrder={2} castShadow />
        <mesh geometry={stuff.water} material={stuff.waterMat} renderOrder={1} />
        <mesh geometry={stuff.collar} material={stuff.white} position={[0, 1.4, 0]} castShadow />
        <mesh geometry={stuff.stem} material={stuff.white} position={[0, 1.52, 0]} castShadow />
        <mesh geometry={stuff.head} material={stuff.white} position={[0, 1.68, 0.12]} castShadow />
        <mesh geometry={stuff.nozzle} material={stuff.white} position={[0, 1.7, 0.45]} rotation={[Math.PI / 2, 0, 0]} castShadow />
        <mesh ref={trigger} geometry={stuff.trigger} material={stuff.green} position={[0, 1.5, 0.3]} />
        <mesh geometry={stuff.loop} material={stuff.cordMat} position={[0, LOOP_TOP - 0.13, -0.05]} />
        <object3D ref={nozzle} position={NOZZLE} />
      </group>
      <points geometry={stuff.mistGeo} material={stuff.mistMat} frustumCulled={false} renderOrder={6} raycast={noHit} />
    </>
  )
}
