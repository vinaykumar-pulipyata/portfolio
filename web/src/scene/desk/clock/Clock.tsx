import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lathe } from '../../shared/lathe'
import { startTicking } from '../../shared/sound'
import { SETUP_Z } from '../../room/wallConst'
import { CANVAS_H, CANVAS_W, FlapBoard } from './clockFace'

// ---- spec, in scene units (1 unit = 100 mm): a flap clock on a stem, about 200 mm tall ----
const BASE_R = 0.42 // round stand
const BASE_H = 0.07
const STEM_R = 0.04
const STEM_TOP = 1.5 // where the stem meets the head
const HEAD = { w: 1.24, h: 0.5, d: 0.2 } // white head that holds the display
const HEAD_Y = STEM_TOP + HEAD.h / 2 - 0.04 // the stem goes a little way into the head
const HEAD_TILT = -0.14 // leans back, so the face looks up toward you
const TOTAL_H = HEAD_Y + HEAD.h / 2 + 0.03

/** Where the clock stands on the desk, in the desk's left corner, turned a little toward the laptop. */
const REST_POS = new THREE.Vector3(-4.4, 0, -1.0 + SETUP_Z)
const REST_YAW = 0.35
const PICK_DISTANCE = 3.4 // how far in front of the camera it floats when picked up

/** Advance the flap board (a plain function: it runs every frame, and only repaints when a flap moved). */
function refreshFace(board: FlapBoard, ctx: CanvasRenderingContext2D, face: THREE.CanvasTexture) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (board.tick(ctx, new Date(), performance.now(), !reduced)) face.needsUpdate = true
}

/** Where the picked-up clock floats: in front of the camera, upright and turned to face it. Fills `tmp.target` and `tmp.obj`. */
function computePickPose(camera: THREE.Camera, tmp: { obj: THREE.Object3D; fwd: THREE.Vector3; target: THREE.Vector3 }) {
  camera.getWorldDirection(tmp.fwd)
  tmp.target.copy(camera.position).addScaledVector(tmp.fwd, PICK_DISTANCE)
  tmp.target.y -= HEAD_Y // the clock's origin is its base; put the display on the view's centre line
  tmp.obj.position.copy(tmp.target)
  tmp.obj.lookAt(camera.position.x, tmp.target.y, camera.position.z)
}

const moveClock = (g: THREE.Group, pos: THREE.Vector3, quat: THREE.Quaternion, k: number) => {
  g.position.lerp(pos, k)
  g.quaternion.slerp(quat, k)
}

const togglePick = (pick: RefObject<boolean>) => {
  pick.current = !pick.current
}

/** Tick while the clock is in your hands: start when it is picked up, stop when it is put back, however that happens (a plain function: it runs every frame). */
const syncTicking = (stop: RefObject<(() => void) | null>, picked: boolean) => {
  if (picked && !stop.current) stop.current = startTicking()
  else if (!picked && stop.current) {
    stop.current()
    stop.current = null
  }
}

const putDown = (pick: RefObject<boolean>) => {
  pick.current = false
}

/**
 * An airport-style split-flap desk clock on a round stand and a silver stem, showing the real time
 * with seconds, AM/PM and the date. Click it to pick it up (it floats in front of the camera, facing
 * you); click it again, click elsewhere or press Esc to put it back. `pick` is shared with the scene.
 */
export default function Clock({ env, pick }: { env: THREE.Texture; pick: RefObject<boolean> }) {
  const root = useRef<THREE.Group>(null)
  const stopTick = useRef<(() => void) | null>(null)

  const stuff = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = CANVAS_W
    canvas.height = CANVAS_H
    const ctx = canvas.getContext('2d')!
    const face = new THREE.CanvasTexture(canvas)
    face.colorSpace = THREE.SRGBColorSpace
    face.anisotropy = 8
    return {
      board: new FlapBoard(),
      ctx,
      face,
      // a turned stand: a rubber ring underneath, a flat top that rises to a collar around the stem
      base: lathe([[0, 0], [BASE_R - 0.02, 0], [BASE_R, 0.012], [BASE_R, BASE_H - 0.02], [BASE_R - 0.025, BASE_H], [0.12, BASE_H], [0.09, BASE_H + 0.03], [STEM_R + 0.012, BASE_H + 0.05], [0, BASE_H + 0.05]]),
      foot: new THREE.TorusGeometry(BASE_R - 0.07, 0.014, 10, 64),
      ring: new THREE.TorusGeometry(BASE_R - 0.012, 0.009, 10, 64),
      stem: new THREE.CylinderGeometry(STEM_R, STEM_R, STEM_TOP - BASE_H, 32),
      collar: new THREE.CylinderGeometry(STEM_R + 0.018, STEM_R + 0.018, 0.05, 32),
      joint: new THREE.SphereGeometry(0.06, 24, 16),
      head: new RoundedBoxGeometry(HEAD.w, HEAD.h, HEAD.d, 4, 0.045),
      bezel: new RoundedBoxGeometry(1.12, 0.4, 0.03, 3, 0.012),
      screw: new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12),
      screen: new THREE.PlaneGeometry(1.04, (1.04 * CANVAS_H) / CANVAS_W),
      glass: new THREE.PlaneGeometry(1.08, 0.36),
      caseMat: new THREE.MeshPhysicalMaterial({ color: '#f2f0eb', roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.6 }),
      standMat: new THREE.MeshPhysicalMaterial({ color: '#efede8', roughness: 0.4, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.6 }),
      brass: new THREE.MeshStandardMaterial({ color: '#d2d4d7', roughness: 0.22, metalness: 1, envMap: env, envMapIntensity: 1 }), // polished silver trim
      rubber: new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.92, metalness: 0 }),
      bezelMat: new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.7 }),
      glassMat: new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false, envMap: env, envMapIntensity: 1.2 }),
    }
  }, [env])
  useEffect(() => () => {
    stuff.face.dispose()
    ;[stuff.base, stuff.foot, stuff.ring, stuff.stem, stuff.collar, stuff.joint, stuff.head, stuff.bezel, stuff.screw, stuff.screen, stuff.glass, stuff.caseMat, stuff.standMat, stuff.brass, stuff.rubber, stuff.bezelMat, stuff.glassMat].forEach((x) => x.dispose())
  }, [stuff])

  useEffect(() => () => stopTick.current?.(), []) // silence on the way out

  // Esc puts it down
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') putDown(pick)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pick])

  const rest = useMemo(
    () => ({ pos: REST_POS.clone(), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, REST_YAW, 0)) }),
    [],
  )
  const tmp = useMemo(() => ({ obj: new THREE.Object3D(), fwd: new THREE.Vector3(), target: new THREE.Vector3() }), [])

  useFrame((state, dt) => {
    const g = root.current
    if (!g) return

    refreshFace(stuff.board, stuff.ctx, stuff.face) // the first frame paints the face before anything is shown
    syncTicking(stopTick, pick.current)

    // pose: on the desk, or floating in front of the camera and facing it
    const k = 1 - Math.exp(-dt * 6)
    let pos = rest.pos
    let quat = rest.quat
    if (pick.current) {
      computePickPose(state.camera, tmp)
      pos = tmp.target
      quat = tmp.obj.quaternion
    }
    moveClock(g, pos, quat, k)
  })

  const setCursor = (c: string) => {
    document.body.style.cursor = c
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    togglePick(pick)
  }

  return (
    <group
      ref={root}
      name="DigitalClock"
      position={REST_POS}
      rotation={[0, REST_YAW, 0]}
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        setCursor('pointer')
      }}
      onPointerOut={() => setCursor('')}
    >
      {/* the stand: a white round base with a silver edge ring, a rubber ring underneath, a silver stem and collar */}
      <mesh name="ClockStand" geometry={stuff.base} material={stuff.standMat} castShadow receiveShadow />
      <mesh geometry={stuff.ring} material={stuff.brass} position={[0, BASE_H - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={stuff.foot} material={stuff.rubber} position={[0, 0.006, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh name="ClockStem" geometry={stuff.stem} material={stuff.brass} position={[0, (BASE_H + STEM_TOP) / 2, 0]} castShadow />
      <mesh geometry={stuff.collar} material={stuff.brass} position={[0, BASE_H + 0.06, 0]} />
      <mesh geometry={stuff.joint} material={stuff.brass} position={[0, STEM_TOP, 0]} />

      {/* the head: a white case leaning back a little, with the display set into its front */}
      <group name="ClockHead" position={[0, HEAD_Y, 0]} rotation={[HEAD_TILT, 0, 0]}>
        <mesh name="ClockCase" geometry={stuff.head} material={stuff.caseMat} castShadow receiveShadow />
        <group name="ClockFace" position={[0, 0, HEAD.d / 2]}>
          <mesh name="ClockBezel" geometry={stuff.bezel} material={stuff.bezelMat} position={[0, 0, 0.006]} />
          <mesh name="ClockDisplay" geometry={stuff.screen} position={[0, 0, 0.022]}>
            <meshBasicMaterial map={stuff.face} toneMapped={false} />
          </mesh>
          <mesh name="ClockGlass" geometry={stuff.glass} material={stuff.glassMat} position={[0, 0, 0.024]} renderOrder={2} />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={stuff.screw} material={stuff.brass} position={[sx * 0.585, 0.17, 0.004]} rotation={[Math.PI / 2, 0, 0]} />
          ))}
        </group>
      </group>

      {/* the display's own warm light on the desk in front of it */}
      <pointLight color="#ffd9a0" intensity={0.8} distance={2.4} decay={2} position={[0, TOTAL_H * 0.6, 0.8]} />
    </group>
  )
}
