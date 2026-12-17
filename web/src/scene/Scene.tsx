import { useEffect, useMemo, useRef, type RefObject, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { markDone, markFailed } from '../boot/loading'
import Clock from './desk/clock/Clock'
import CoffeeCup from './desk/CoffeeCup'
import SprayBottle from './desk/SprayBottle'
import Desk from './desk/Desk'
import DeskProps from './desk/DeskProps'
import ContactBlobs from './desk/ContactBlobs'
import EarbudsCase from './desk/EarbudsCase'
import { phoneSays } from './phoneSays'
import DeskWatch from '../watch/DeskWatch'
import { STAND_SHADOW } from '../watch/deskPlacement'
import Batmobile from './desk/batmobile/Batmobile'
import { REST as TUMBLER_REST } from './desk/batmobile/config'
import PirateShipDisplay from './desk/pirate/PirateShipDisplay'
import GamingChair from './desk/GamingChair'
import Laptop, { type LaptopHandles } from './laptop/Laptop'
import { OPEN_ANGLE, screenPose } from './laptop/dims'
import Lights from './lighting/Lights'
import type { CurtainState } from './room/curtainState'
import Room from './room/Room'
import StickyNotes from './room/StickyNotes'
import QuestionBlockLight from './room/QuestionBlockLight'
import AdaptiveDpr from './post/AdaptiveDpr'
import PostFx from './post/PostFx'
import { focusState } from './post/focus'
import WallAO from './room/WallAO'
import DustMotes from './room/DustMotes'
import { newLed, type LedState } from './room/ledState'
import { FLOOR_Y, LAPTOP_X, PAUSE_DIST, SETUP_Z, WALL_X, WIN_W, WIN_Z } from './room/wallConst'
import { CAM_DUR, CAM_START, HOVER_CRACK, LID_START, PAUSE_T, SETTLE_T, TURN_T, WALK_BACK, WALK_T, WALK_TOTAL, clamp01, easeCamera, easeInOut, lidSpring, sineInOut, smoothstep, startFit } from './motion'
import { FOV, engagedDistance } from './screenFit'
import { writeScreenQuad } from './screenQuad'
import { studioEnvironment } from './lighting/environment'

interface StageProps {
  /** The boot is over and the camera is on its way: walk to the window, pause, turn left to the desk. */
  walking: boolean
  /** The walk is over (or there was none): the laptop can be clicked. */
  arrived: boolean
  onWalked: () => void
  /** The visitor is at the laptop: the camera leans in on its screen. False: back at the desk. */
  opening: boolean
  /** The camera has finished leaning in. */
  onOpened: () => void
  /** The portfolio sits inside the laptop's screen, so the camera stops short and leaves the laptop's frame in view. */
  embedded: boolean
  /** Shutting down: the screen goes dark, the camera eases back to the desk and the lid closes; the laptop then waits for a click again. */
  closing: boolean
  /** The visitor clicked the laptop. */
  onStart: () => void
}

// ---- the camera journey: fixed poses, in scene units (1 unit = 100 mm) ----
/** Shutting down: the lid starts to close this long after it begins (the camera eases back first), and takes this long (seconds). */
const CLOSE_DELAY = 1.0
const CLOSE_DUR = 0.9
const EYE = 8.5 // eye height above the desk top: about 1.6 m above the floor
// The settled view: the visitor is sitting in the chair, eyes about 1.1 m above the floor and 60 cm from the laptop, looking down at the desk.
const FINAL_POS = new THREE.Vector3(-0.2, 4.6, 5.6)
const FINAL_LOOK = new THREE.Vector3(-0.2, 1.6, -1.6)
// The first frame shows the whole window ahead and most of the desk along the left wall: the visitor comes in off-centre,
// looks down at the room, and straightens up and raises their eyes as they walk toward the window.
const START_Z = 9
const START_YAW = (24 * Math.PI) / 180 // heading toward the desk and the window's corner of the room
const PAUSE_Z = 7 // the walk bends toward the desk's side of the room
const PITCH_START = -0.3
const PITCH_PAUSE = -0.12 // looking at the window when they stop

// Turning in the chair to the window: the visitor leans back a little, swivels right and the lens opens wider, so the whole window fits.
const WINDOW_LEAN = new THREE.Vector3(-2, 0.4, 0.6)
const PITCH_WINDOW = -0.1
const FOV_WINDOW = 64

/** Ease how far the visitor has turned toward the window; turning back is slower than turning to it (a plain function, so the component never mutates a ref it was handed). */
function stepWindowLook(look: RefObject<number>, target: number, dt: number) {
  look.current += (target - look.current) * (1 - Math.exp(-dt * (target > look.current ? 1.6 : 0.7)))
}

/** Change the lens (a plain function, so the component never mutates the camera it was handed). */
function setLens(cam: THREE.PerspectiveCamera, fov: number) {
  if (Math.abs(cam.fov - fov) < 1e-4) return
  cam.fov = fov
  cam.updateProjectionMatrix()
}

/** Sets everything that reacts to the lid: its angle, the screen waking up, the backlight, the glow. */
function applyLidState(h: LaptopHandles, glow: THREE.PointLight | null, angle: number, lidP: number, camP: number, center: THREE.Vector3, normal: THREE.Vector3) {
  const on = smoothstep(0.08, 0.3, clamp01(lidP)) // the screen wakes as the lid passes about 9 to 32 degrees
  if (h.lid.current) h.lid.current.rotation.x = -angle
  h.screen.current?.color.setScalar(on)
  if (h.well.current) h.well.current.emissiveIntensity = 0.12 * on // keyboard backlight leaking between the caps
  h.led.current?.color.setRGB(0.15 * on, 1 * on, 0.35 * on) // camera indicator
  if (h.glass.current) h.glass.current.opacity = 0.12 * (1 - camP) // fades out so the hand-off to the title screen is clean
  if (glow) {
    glow.intensity = 1.4 * on
    glow.position.set(center.x, center.y + normal.y * 0.5, center.z + normal.z * 0.5)
  }
}

/**
 * Drives the camera journey: from the entrance, forward to the window, a pause, a slow turn to the
 * left that reveals the desk, a settle; and, after a click on the closed laptop, the lid lifting and the move in on its screen.
 */
function Rig({
  opening,
  walking,
  arrived,
  onWalked,
  onOpened,
  embedded,
  closing,
  handles,
  glow,
  hover,
  windowLook,
  sprayView,
}: Omit<StageProps, 'onStart'> & { handles: LaptopHandles; glow: RefObject<THREE.PointLight | null>; hover: RefObject<boolean>; windowLook: RefObject<number>; sprayView: RefObject<number> }) {
  const crack = useRef(0) // lid angle while the laptop waits: a little open when the pointer is on it
  const crack0 = useRef(0) // the crack at the moment of the click, so the opening starts from it without a jump
  const close = useRef({ t: 0, p: 0 }) // shutting down: seconds since it began, and how far the lid has swung shut (0 to 1)
  const engage = useRef({ t0: -1, camT: 0, signalled: false }) // t0: when the laptop was first clicked; camT: how far in the camera is, 0 to 1
  const walkT0 = useRef<number | null>(null)
  const walked = useRef(false)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const { camera, size } = useThree()

  // the open screen the camera ends in front of
  const poses = useMemo(() => {
    const open = screenPose(OPEN_ANGLE)
    return { center: new THREE.Vector3(LAPTOP_X, open.cy, open.cz + SETUP_Z), normal: new THREE.Vector3(0, open.ny, open.nz) }
  }, [])
  const sway = useRef({ x: 0, y: 0 }) // the pointer, smoothed
  const deskT = useRef(0) // how long the camera has been back at the desk (the window turn waits for it)
  const edge = useRef(0) // the pointer's x, smoothed quickly: it decides when you turn to the window (the slow sway above must not delay that)
  const scratch = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3(), end: new THREE.Vector3(), fin: new THREE.Vector3(), from: new THREE.Vector3(), dir: new THREE.Vector3(), df: new THREE.Vector3() })

  useFrame((state, dt) => {
    const speed = reduced ? 4 : 1
    const { pos, look, end, fin, from, dir, df } = scratch.current
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height

    // where the camera stops when it leans in: with the portfolio inside the screen, far enough back to leave the laptop's frame in view
    end.copy(poses.center).addScaledVector(poses.normal, engagedDistance(aspect, embedded))

    // where the camera settles (pulled further back on narrow screens)
    fin.subVectors(FINAL_POS, FINAL_LOOK).multiplyScalar(startFit(aspect)).add(FINAL_LOOK)

    // progress through the journey, in seconds
    let tw = 0
    if (arrived) tw = WALK_TOTAL
    else if (walking) {
      if (walkT0.current === null) walkT0.current = state.clock.elapsedTime
      tw = (state.clock.elapsedTime - walkT0.current) * speed
      if (tw >= WALK_TOTAL && !walked.current) {
        walked.current = true
        onWalked()
      }
    }
    tw = Math.min(tw, WALK_TOTAL)
    const walkE = sineInOut(tw / WALK_T) // gentle acceleration and deceleration
    const turnE = sineInOut((tw - WALK_T - PAUSE_T) / TURN_T) // the slow turn to the left
    const settled = smoothstep(WALK_TOTAL - SETTLE_T, WALK_TOTAL, tw)

    // waiting for the first click: the lid eases open a few degrees while the pointer rests on the laptop
    const eg = engage.current
    if (eg.t0 < 0) crack.current += ((hover.current && !reduced ? HOVER_CRACK : 0) - crack.current) * (1 - Math.exp(-dt * 7))

    // shutting down: the screen goes dark at once, the camera eases back to the desk (opening is false), then the lid swings shut;
    // when the app says it is done, the laptop is reset to wait for a click again
    const cl = close.current
    if (closing && eg.t0 >= 0) {
      cl.t += dt * speed
      cl.p = clamp01((cl.t - CLOSE_DELAY) / CLOSE_DUR)
    } else if (!closing && cl.p >= 1) {
      eg.t0 = -1
      eg.camT = 0
      eg.signalled = false
      crack.current = 0
      crack0.current = 0
      cl.t = 0
      cl.p = 0
    } else if (!closing) cl.t = 0

    // the first click: the lid lifts with a little overshoot and the screen wakes; it stays open until the laptop is shut down
    if (eg.t0 < 0 && opening) {
      eg.t0 = state.clock.elapsedTime
      crack0.current = crack.current
    }
    const sinceClick = eg.t0 < 0 ? -1 : (state.clock.elapsedTime - eg.t0) * speed
    const lidP = sinceClick < 0 ? 0 : lidSpring(sinceClick - LID_START)
    let angle = sinceClick < 0 ? crack.current : crack0.current * (1 - lidP) + OPEN_ANGLE * lidP
    if (cl.p > 0) angle = OPEN_ANGLE * (1 - easeInOut(cl.p)) // swinging shut
    const lidShown = lidP * (1 - clamp01(cl.t / 0.5)) // the screen is dark within half a second of the shutdown

    // the camera leans in on the screen when you are at the laptop, and eases back out to the desk when you leave it
    if (opening && sinceClick >= CAM_START) eg.camT = Math.min(1, eg.camT + (dt * speed) / CAM_DUR)
    else if (!opening) eg.camT = Math.max(0, eg.camT - (dt * speed) / 1.5)
    const camP = easeCamera(eg.camT)
    if (eg.camT >= 1 && !eg.signalled) {
      eg.signalled = true
      onOpened()
    } else if (eg.camT < 1) eg.signalled = false
    applyLidState(handles, glow.current, angle, lidShown, camP, poses.center, poses.normal)
    // a rack focus on the way in to the laptop's screen and on the way back: the room softens in the middle of the move and is sharp at both ends
    focusState.amount = reduced ? 0 : Math.sin(Math.PI * camP) * 0.9
    focusState.distance = camera.position.distanceTo(poses.center)

    // the walk: along the middle of the room toward the window, at eye height, with a faint footstep bob
    from.set(WALL_X - PAUSE_DIST - WALK_BACK * (1 - walkE), EYE, START_Z + (PAUSE_Z - START_Z) * walkE)
    if (!reduced && tw < WALK_T) from.y += Math.sin(tw * 7.2) * 0.03 * Math.sin(walkE * Math.PI)
    // then the turn: the camera steps on to its final spot in front of the desk as it looks round to the left
    pos.set(from.x + (fin.x - from.x) * turnE, from.y + (fin.y - from.y) * turnE, from.z + (fin.z - from.z) * turnE)

    // the view turns a little toward the mouse once it has settled; it fades out as the camera moves in
    const p = sway.current
    p.x += ((reduced ? 0 : state.pointer.x) - p.x) * (1 - Math.exp(-dt * 1.2)) // slow: the view trails the mouse by about a second
    p.y += ((reduced ? 0 : state.pointer.y) - p.y) * (1 - Math.exp(-dt * 1.2))
    edge.current += ((reduced ? 0 : state.pointer.x) - edge.current) * (1 - Math.exp(-dt * 3))
    const k = settled * (1 - camP)
    // With the mouse right at the right edge (the window's side) you lean back and swivel in the chair toward the window, the lens
    // widening until the whole window is in frame; take the mouse back toward the middle and you swivel back to the desk.
    // it takes the far right edge to turn to the window, and then it stays on the window until the mouse is taken over to the desk
    // (the left of the screen); anywhere in between it stays as it is, so it never flickers between the two
    // The turn to the window only starts once the camera is back at the desk and has rested there a moment: leaving the laptop screen
    // by the right edge first eases back to the desk, and only then, if the mouse is still out at the right, to the window.
    deskT.current = camP < 0.02 && !opening ? deskT.current + dt : 0
    const atDesk = deskT.current > 0.6
    // and never while something is held up in the middle of the view: then the view stays where it is (it does not start turning to the window)
    const holding = phoneSays.getCentered()
    const toWindow = !atDesk ? 0 : holding ? (windowLook.current > 0.5 ? 1 : 0) : edge.current > 0.75 ? 1 : edge.current < -0.15 ? 0 : windowLook.current > 0.5 ? 1 : 0
    stepWindowLook(windowLook, toWindow, dt)
    const w = windowLook.current * k
    pos.addScaledVector(WINDOW_LEAN, w)

    // where it looks: down the room at first, then yawing 90 degrees to the left (toward -z) and tipping down to the desk
    df.subVectors(FINAL_LOOK, fin)
    const dist = df.length()
    const pitchEnd = Math.atan2(df.y, Math.hypot(df.x, df.z))
    const pitchWalk = PITCH_START + (PITCH_PAUSE - PITCH_START) * walkE
    const yawWalk = START_YAW * (1 - walkE) + Math.atan2(PAUSE_Z - WIN_Z, PAUSE_DIST) * walkE // at the pause: facing the middle of the window
    const pitchDesk = pitchWalk + (pitchEnd - pitchWalk) * smoothstep(0, 1, turnE)
    const pitch = pitchDesk + (PITCH_WINDOW - pitchDesk) * w
    const yawDesk = yawWalk + (Math.PI / 2 - yawWalk) * turnE
    const edgeL = Math.atan2(pos.z - (WIN_Z - WIN_W / 2), WALL_X - pos.x) // the angles to the window's two edges
    const edgeR = Math.atan2(pos.z - (WIN_Z + WIN_W / 2), WALL_X - pos.x)
    const yaw = yawDesk + ((edgeL + edgeR) / 2 - yawDesk) * w // turn to the middle of what the window spans
    dir.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch))
    look.copy(pos).addScaledVector(dir, dist)

    // after the click: from the settled view in to the screen
    pos.lerp(end, camP)
    look.lerp(poses.center, camP)

    pos.x += (p.x * 0.7 * (1 - w) + 0.6 * sprayView.current) * k // and the view drifts right to keep the sprayer in sight while it works
    pos.y += p.y * 0.18 * k
    look.x += (p.x * 1.5 * (1 - w) + 2.4 * sprayView.current) * k
    look.y += p.y * 0.45 * k
    setLens(cam, FOV + (FOV_WINDOW - FOV) * w)
    cam.position.copy(pos)
    cam.lookAt(look)
    writeScreenQuad(cam, poses.center, poses.normal, size.width, size.height) // tell the page where the laptop's screen is, so the portfolio can sit on it
  })
  return null
}

/** Put the clock back on the desk (a plain function, so the scene components never mutate their props). */
const putDown = (pick: RefObject<boolean>) => {
  pick.current = false
}

function Stage({ opening, walking, arrived, onWalked, onOpened, embedded, closing, onStart, pick, pearl, tumbler, phone, watchHeld }: StageProps & { pick: RefObject<boolean>; pearl: RefObject<boolean>; tumbler: RefObject<boolean>; phone: RefObject<boolean>; watchHeld: RefObject<boolean> }) {
  const curtains = useRef<CurtainState>({ value: 1, target: 1 }) // the curtains start open
  const led = useRef<LedState>(newLed()) // the question-block light follows the time of day
  const sprayView = useRef(0) // how far the view follows the sprayer to the right, 0 to 1
  const wet = useRef(0) // how wet the plants' leaves are after a spray, 0 to 1
  const windowLook = useRef(0) // how far the visitor has turned in the chair toward the window, 0 to 1 (the night sounds follow it)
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

  // the start hint steps aside while something is brought to the middle of the view
  useFrame(() => {
    phoneSays.setCentered(pearl.current || tumbler.current || pick.current || phone.current || watchHeld.current)
  })

  const handles: LaptopHandles = {
    lid: useRef<THREE.Group>(null),
    screen: useRef<THREE.MeshBasicMaterial>(null),
    glass: useRef<THREE.MeshPhysicalMaterial>(null),
    well: useRef<THREE.MeshStandardMaterial>(null),
    led: useRef<THREE.MeshBasicMaterial>(null),
  }
  const glow = useRef<THREE.PointLight>(null)
  const hover = useRef(false)

  // once the camera starts moving in on the laptop, the clock goes back to its place and the pointer is plain again
  useEffect(() => {
    if (!opening) return
    putDown(pick)
    putDown(pearl)
    putDown(tumbler)
    putDown(phone)
    putDown(watchHeld)
    document.body.style.cursor = ''
  }, [opening, pick, pearl, tumbler, phone, watchHeld])

  return (
    <>
      <Rig opening={opening} walking={walking} arrived={arrived} onWalked={onWalked} onOpened={onOpened} embedded={embedded} closing={closing} handles={handles} glow={glow} hover={hover} windowLook={windowLook} sprayView={sprayView} />
      <Lights glow={glow} curtains={curtains} led={led} />
      <Room env={envTarget.texture} curtains={curtains} windowLook={windowLook} />
      <Desk env={envTarget.texture} />
      <WallAO />
      <DustMotes curtains={curtains} />
      <DeskProps env={envTarget.texture} wet={wet} phone={phone} others={[pearl, tumbler, pick, watchHeld]} />
      <SprayBottle env={envTarget.texture} wet={wet} view={sprayView} />
      <StickyNotes />
      <QuestionBlockLight state={led} />
      <Clock env={envTarget.texture} pick={pick} />
      <CoffeeCup env={envTarget.texture} />
      <ContactBlobs blobs={[{ x: 2.7, y: 0.012, z: 0.95, w: 1.7, d: 1.7, opacity: 0.5 }]} /> {/* under the coaster */}
      <EarbudsCase env={envTarget.texture} />
      {/* the Seiko on its stand behind the earbuds: it keeps real time; a click brings it to the middle of the view (3D view or exploded view) */}
      <DeskWatch env={envTarget.texture} held={watchHeld} rivals={[pearl, tumbler, pick, phone]} />
      <ContactBlobs blobs={[{ x: STAND_SHADOW.x, y: 0.012, z: STAND_SHADOW.z, w: STAND_SHADOW.w, d: STAND_SHADOW.d, opacity: 0.6, yaw: STAND_SHADOW.yaw }]} />
      {/* the pirate-ship wave toy, right of the laptop */}
      <PirateShipDisplay env={envTarget.texture} held={pearl} rest={[2.0, 0, -2.3]} restScale={0.18} restYaw={0.08} />
      <ContactBlobs blobs={[{ x: 2.0, y: 0.012, z: -2.3, w: 1.4, d: 0.85, opacity: 0.55 }]} />
      {/* the Dark Knight Tumbler, in front of the ship */}
      <Batmobile env={envTarget.texture} held={tumbler} rival={pearl} />
      <ContactBlobs blobs={[{ x: TUMBLER_REST[0], y: 0.012, z: TUMBLER_REST[2], w: 2.15, d: 1.3, opacity: 0.6 }]} />
      <group position={[LAPTOP_X, 0, SETUP_Z]}>
        <Laptop handles={handles} env={envTarget.texture} startable={arrived && !opening} hover={hover} onStart={onStart} />
      </group>
      <ContactBlobs blobs={[{ x: -0.2, y: FLOOR_Y + 0.012, z: 6.0, w: 9, d: 9, opacity: 0.6 }]} /> {/* under the chair, on the floor */}
      {/* the gaming chair, pulled up to the desk in front of the laptop; the visitor's eyes end up on it */}
      <GamingChair env={envTarget.texture} position={[-0.2, FLOOR_Y, 6.0]} yaw={Math.PI} />
    </>
  )
}

export default function Scene({ opening, walking, arrived, onWalked, onOpened, embedded, closing, onStart }: StageProps) {
  // The pixel density is one stable number, lowered by <AdaptiveDpr/> if the chip cannot keep up (a new `[1, 2]` array on each render made the
  // renderer reset it to 2 every time the scene re-rendered).
  const [dpr, setDpr] = useState(() => Math.min(2, window.devicePixelRatio || 1))
  const pearl = useRef(false) // whether the Black Pearl is brought to the middle of the view
  const tumbler = useRef(false) // whether the Tumbler is brought to the middle of the view
  const phone = useRef(false) // whether the phone is lifted off its stand and held up to scan
  const watchHeld = useRef(false) // whether the Seiko is brought to the middle of the view and taken apart
  const pick = useRef(false) // whether the clock is picked up; shared by the clock and the canvas
  return (
    <>
    <Canvas
      className="scene"
      aria-hidden="true"
      shadows="percentage"
      camera={{ fov: FOV, near: 0.1, far: 120, position: [WALL_X - PAUSE_DIST - WALK_BACK, EYE, START_Z] }}
      onPointerMissed={() => { putDown(pick); putDown(pearl); putDown(tumbler); putDown(phone); putDown(watchHeld) }} // a click on empty space puts the clock, the ship, the Tumbler and the phone down
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping // filmic roll-off keeps the window and the lamps from clipping
        gl.toneMappingExposure = 1.05
      }}
    >
      <color attach="background" args={['#0a0c0b']} />
      <fog attach="fog" args={['#0a0c0b', 60, 140]} />
      <PostFx />
      <AdaptiveDpr dpr={dpr} onLower={setDpr} />
      <Stage opening={opening} walking={walking} arrived={arrived} onWalked={onWalked} onOpened={onOpened} embedded={embedded} closing={closing} onStart={onStart} pick={pick} pearl={pearl} tumbler={tumbler} phone={phone} watchHeld={watchHeld} />
    </Canvas>
    <div className="scene-vignette" aria-hidden="true" />
    </>
  )
}
