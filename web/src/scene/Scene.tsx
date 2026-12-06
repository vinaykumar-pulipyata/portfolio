import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { markDone, markFailed } from '../boot/loading'
import Clock from './desk/clock/Clock'
import Desk from './desk/Desk'
import DeskProps from './desk/DeskProps'
import Laptop, { type LaptopHandles } from './laptop/Laptop'
import { OPEN_ANGLE, SCREEN, screenPose } from './laptop/dims'
import Lights from './lighting/Lights'
import type { CurtainState } from './room/curtainState'
import Room from './room/Room'
import { newLed, type LedState } from './room/ledState'
import WallLed from './room/WallLed'
import { CAM_DUR, CAM_START, HOVER_CRACK, LID_START, TOTAL, clamp01, easeInOut, lidSpring, smoothstep, startFit } from './motion'
import { studioEnvironment } from './lighting/environment'

interface StageProps {
  opening: boolean
  onOpened: () => void
  /** The visitor clicked the closed laptop. */
  onStart: () => void
}

/** Sets everything that reacts to the lid: its angle, the screen waking up, the backlight, the glow. */
function applyLidState(
  h: LaptopHandles,
  glow: THREE.PointLight | null,
  angle: number,
  lidP: number,
  camP: number,
  center: THREE.Vector3,
  normal: THREE.Vector3,
) {
  const on = smoothstep(0.08, 0.3, clamp01(lidP)) // the screen wakes as the lid passes about 9 to 32 degrees
  if (h.lid.current) h.lid.current.rotation.x = -angle
  h.screen.current?.color.setScalar(on)
  if (h.well.current) h.well.current.emissiveIntensity = 0.55 * on // keyboard backlight leaking between the caps
  h.led.current?.color.setRGB(0.15 * on, 1 * on, 0.35 * on) // camera indicator
  if (h.glass.current) h.glass.current.opacity = 0.12 * (1 - camP) // fades out so the hand-off to the boot screen is clean
  if (glow) {
    glow.intensity = 1.4 * on
    glow.position.set(0, center.y + normal.y * 0.5, center.z + normal.z * 0.5)
  }
}

/** Drives the whole opening: lid, screen wake-up, glow on the keys, and the camera. */
function Rig({
  opening,
  onOpened,
  handles,
  glow,
  hover,
}: Omit<StageProps, 'onStart'> & { handles: LaptopHandles; glow: RefObject<THREE.PointLight | null>; hover: RefObject<boolean> }) {
  const t0 = useRef<number | null>(null)
  const finished = useRef(false)
  const crack = useRef(0) // lid angle while the laptop waits: a little open when the pointer is on it
  const crack0 = useRef(0) // the crack at the moment of the click, so the opening starts from it without a jump
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const { camera, size } = useThree()

  // fixed poses: where the camera starts, and the open screen it ends in front of
  const poses = useMemo(() => {
    const open = screenPose(OPEN_ANGLE)
    return {
      startPos: new THREE.Vector3(0, 2.05, 8.3), // straight on, far enough back to show the laptop and the things around it
      startLook: new THREE.Vector3(0, 0.7, 0),
      center: new THREE.Vector3(0, open.cy, open.cz),
      normal: new THREE.Vector3(0, open.ny, open.nz),
    }
  }, [])
  const look3 = useRef({ x: 0, y: 0 }) // the pointer, smoothed: the room sways a little as the mouse moves
  const scratch = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3(), end: new THREE.Vector3(), start: new THREE.Vector3() })

  useFrame((state, dt) => {
    const speed = reduced ? 4 : 1
    const { pos, look, end, start } = scratch.current
    const cam = camera as THREE.PerspectiveCamera

    // end of the move: far enough back that the screen just covers the viewport
    const tan = Math.tan((cam.fov * Math.PI) / 360)
    const aspect = size.width / size.height
    const dist = Math.min(SCREEN.h / (2 * tan), SCREEN.w / (2 * tan * aspect))
    end.copy(poses.center).addScaledVector(poses.normal, dist)

    // waiting for the click: the lid eases open a few degrees while the pointer rests on the laptop
    if (!opening) crack.current += ((hover.current && !reduced ? HOVER_CRACK : 0) - crack.current) * (1 - Math.exp(-dt * 7))

    let lidP = 0
    let camP = 0
    let angle = crack.current
    if (opening) {
      if (t0.current === null) {
        t0.current = state.clock.elapsedTime
        crack0.current = crack.current
      }
      const t = (state.clock.elapsedTime - t0.current) * speed
      lidP = lidSpring(t - LID_START)
      camP = easeInOut(clamp01((t - CAM_START) / CAM_DUR))
      angle = crack0.current * (1 - lidP) + OPEN_ANGLE * lidP
      if (t >= TOTAL && !finished.current) {
        finished.current = true
        onOpened()
      }
    }

    applyLidState(handles, glow.current, angle, lidP, camP, poses.center, poses.normal)

    // camera: an eased move along a gentle arc, with a trace of hand-held drift that fades to nothing
    const time = state.clock.elapsedTime
    const drift = reduced ? 0 : (1 - camP) * 0.012
    // on narrower screens the camera starts further back, so the whole desk still fits
    start.subVectors(poses.startPos, poses.startLook).multiplyScalar(startFit(size.width / size.height)).add(poses.startLook)
    pos.lerpVectors(start, end, camP)
    // the room moves a little with the mouse: the camera shifts about the laptop, which stays in view; it fades out as the camera moves in
    const sway = look3.current
    sway.x += ((reduced ? 0 : state.pointer.x) - sway.x) * (1 - Math.exp(-dt * 3))
    sway.y += ((reduced ? 0 : state.pointer.y) - sway.y) * (1 - Math.exp(-dt * 3))
    pos.x -= sway.x * 1.1 * (1 - camP) // the camera goes the other way, so the room follows the mouse
    pos.y -= sway.y * 0.4 * (1 - camP)
    pos.x += Math.sin(time * 0.9) * drift + (reduced ? 0 : Math.sin(time * 0.5) * 0.05 * (1 - camP) * (opening ? 0 : 1))
    pos.y += Math.sin(time * 0.7 + 1) * drift
    look.lerpVectors(poses.startLook, poses.center, camP)
    cam.position.copy(pos)
    cam.lookAt(look)
  })
  return null
}

/** Put the clock back on the desk (a plain function, so the scene components never mutate their props). */
const putDown = (pick: RefObject<boolean>) => {
  pick.current = false
}

function Stage({ opening, onOpened, onStart, pick }: StageProps & { pick: RefObject<boolean> }) {
  const curtains = useRef<CurtainState>({ value: 1, target: 1 }) // the curtains start open
  const led = useRef<LedState>(newLed()) // the wall LED follows the time of day
  const gl = useThree((s) => s.gl)
  // the studio is filtered once; every reflective surface shares it
  const envTarget = useMemo(() => studioEnvironment(gl), [gl])
  useEffect(() => () => envTarget.dispose(), [envTarget])
  useEffect(() => markDone('lighting'), [envTarget]) // the studio is built and filtered

  // Compile every shader now, while the boot screen still covers the scene, so the first visible frame never stutters.
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let alive = true
    gl.compileAsync(scene, camera).then(
      () => alive && markDone('shaders'),
      () => markFailed('shaders'),
    )
    return () => {
      alive = false
    }
  }, [gl, scene, camera])

  const handles: LaptopHandles = {
    lid: useRef<THREE.Group>(null),
    screen: useRef<THREE.MeshBasicMaterial>(null),
    glass: useRef<THREE.MeshPhysicalMaterial>(null),
    well: useRef<THREE.MeshStandardMaterial>(null),
    led: useRef<THREE.MeshBasicMaterial>(null),
  }
  const glow = useRef<THREE.PointLight>(null)
  const hover = useRef(false)

  // once the laptop starts opening, the clock goes back to its place and the pointer is plain again
  useEffect(() => {
    if (!opening) return
    putDown(pick)
    document.body.style.cursor = ''
  }, [opening, pick])

  return (
    <>
      <Rig opening={opening} onOpened={onOpened} handles={handles} glow={glow} hover={hover} />
      <Lights glow={glow} curtains={curtains} />
      <Room env={envTarget.texture} curtains={curtains} />
      <Desk env={envTarget.texture} />
      <DeskProps env={envTarget.texture} />
      <WallLed env={envTarget.texture} state={led} />
      <Clock env={envTarget.texture} pick={pick} />
      <Laptop handles={handles} env={envTarget.texture} startable={!opening} hover={hover} onStart={onStart} />
    </>
  )
}

export default function Scene({ opening, onOpened, onStart }: StageProps) {
  const pick = useRef(false) // whether the clock is picked up; shared by the clock and the canvas
  return (
    <Canvas
      className="scene"
      shadows="percentage"
      camera={{ fov: 32, near: 0.1, far: 80, position: [0, 2.05, 8.3] }}
      onPointerMissed={() => putDown(pick)} // a click on empty space puts the clock down
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#0a0c0b']} />
      <fog attach="fog" args={['#0a0c0b', 16, 45]} />
      <Stage opening={opening} onOpened={onOpened} onStart={onStart} pick={pick} />
    </Canvas>
  )
}
