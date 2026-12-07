import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas } from '../shared/canvas'
import { playCase, startMusic } from '../shared/sound'
import { slab } from '../shared/slab'
import { SETUP_Z } from '../room/wallConst'

// A pair of wireless earbuds in a red silicone case, after the reference photos (closed and open,
// plus a studio render of it open): a rounded-square case, hinged at the back, a chibi sticker on the lid, a black wire loop on a
// red tab at the side; inside, a dark tray with a small oval button and two glossy black earbuds. Click the
// case to open or close it, where it lies. About 56 mm wide (1 unit = 100 mm).
// Local frame: the hinge is at the back (-z), the lid opens toward the wall.
const W = 0.56
const D = 0.5
const BODY_H = 0.2
const LID_H = 0.12
const OPEN = 1.85 // radians: about 106 degrees, as in the open photo

/** Where the case lies on the desk, beside the phone. */
const REST_POS = new THREE.Vector3(-3.35, 0, 0.85 + SETUP_Z)
const REST_YAW = 0 // square to the desk edge

/** The small cartoon sticker on the lid: a brown-and-red masked chibi with white eyes and grey fists. */
function stickerTexture(): THREE.CanvasTexture {
  const c = canvas(160, 176)
  const ctx = c.getContext('2d')!
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }
  const poly = (pts: [number, number][]) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#1a1214' // the dark outline
  round(8, 6, 144, 164, 22)
  ctx.fill()
  ctx.fillStyle = '#7a3b2c' // the head
  round(34, 18, 92, 84, 14)
  ctx.fill()
  ctx.fillStyle = '#b86a86' // the paler left half
  round(34, 18, 24, 84, 12)
  ctx.fill()
  ctx.fillStyle = '#16090a' // the black eye patches
  poly([[44, 46], [78, 56], [70, 84], [46, 76]])
  poly([[116, 46], [82, 56], [90, 84], [114, 76]])
  ctx.fillStyle = '#f3ecc2' // the white eyes
  poly([[52, 56], [72, 62], [68, 76], [54, 72]])
  poly([[108, 56], [88, 62], [92, 76], [106, 72]])
  ctx.fillStyle = '#6b3426' // the body
  round(48, 104, 64, 40, 8)
  ctx.fill()
  ctx.fillStyle = '#c9c9c4' // the fists
  ctx.beginPath()
  ctx.arc(30, 124, 17, 0, Math.PI * 2)
  ctx.arc(130, 124, 17, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c7a0b4' // the belt buckle
  round(62, 128, 36, 12, 5)
  ctx.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function makeStuff(env: THREE.Texture) {
  const sticker = stickerTexture()
  return {
    sticker,
    body: slab({ w: W, d: D, h: BODY_H, radius: 0.09, bevel: 0.035, hole: { w: 0.45, d: 0.39, r: 0.06, x: 0, z: 0 } }),
    lid: slab({ w: W, d: D, h: LID_H, radius: 0.09, bevel: 0.04 }),
    tray: new RoundedBoxGeometry(0.46, 0.04, 0.4, 3, 0.04),
    liner: new RoundedBoxGeometry(0.46, 0.012, 0.4, 2, 0.04),
    button: new RoundedBoxGeometry(0.1, 0.012, 0.045, 2, 0.02),
    stickerPlane: new THREE.PlaneGeometry(0.22, 0.24),
    tab: new RoundedBoxGeometry(0.08, 0.05, 0.08, 3, 0.02),
    loop: new THREE.TorusGeometry(0.115, 0.0075, 8, 40),
    budHead: new THREE.SphereGeometry(1, 36, 24), // scaled into the rounded head
    tip: new THREE.SphereGeometry(1, 28, 20), // the soft ear tip, scaled
    stem: new RoundedBoxGeometry(0.046, 0.04, 0.19, 5, 0.019), // the flat stem
    pill: new RoundedBoxGeometry(0.014, 0.006, 0.062, 3, 0.003), // the touch control on the stem
    mic: new THREE.CircleGeometry(0.008, 12),
    recess: new THREE.CircleGeometry(1, 40), // the moulded well, scaled to the earbud's outline
    ring: new RoundedBoxGeometry(0.14, 0.006, 0.07, 3, 0.03),
    led: new THREE.CircleGeometry(0.009, 12),
    silicone: new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.62, metalness: 0, envMap: env, envMapIntensity: 0.4 }),
    stickerMat: new THREE.MeshStandardMaterial({ map: sticker, transparent: true, roughness: 0.5, envMap: env, envMapIntensity: 0.3 }),
    inner: new THREE.MeshStandardMaterial({ color: '#43464c', roughness: 0.45, metalness: 0.2, envMap: env, envMapIntensity: 0.9 }),
    tipMat: new THREE.MeshStandardMaterial({ color: '#1d1e22', roughness: 0.5, metalness: 0, envMap: env, envMapIntensity: 0.5 }),
    grilleMat: new THREE.MeshStandardMaterial({ color: '#5a5d63', roughness: 0.35, metalness: 0.9, envMap: env, envMapIntensity: 0.8 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 1, envMap: env, envMapIntensity: 1 }),
    recessMat: new THREE.MeshBasicMaterial({ color: '#16171a' }),
    ledMat: new THREE.MeshBasicMaterial({ color: '#9fe8ff', toneMapped: false }),
    linerMat: new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.7, metalness: 0 }),
    glossy: new THREE.MeshPhysicalMaterial({ color: '#6b6e76', roughness: 0.14, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 2.4 }),
    pillMat: new THREE.MeshStandardMaterial({ color: '#8a8d94', roughness: 0.3, metalness: 0.8, envMap: env, envMapIntensity: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#b9bdc4', roughness: 0.22, metalness: 1, envMap: env, envMapIntensity: 1 }),
    wire: new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.35, metalness: 0.6, envMap: env, envMapIntensity: 0.8 }),
    buttonMat: new THREE.MeshStandardMaterial({ color: '#2d2f33', roughness: 0.4, metalness: 0.3, envMap: env, envMapIntensity: 0.6 }),
  }
}
type Stuff = ReturnType<typeof makeStuff>

/**
 * One earbud, after the render: a big rounded head with a black ear tip on its outer side and a mic hole, and a flat glossy stem
 * with a light touch control. It lies in the tray with the head at the back and the stem running down toward the front and inward.
 * `outer` is -1 for the left bud (its ear tip is on the left) and +1 for the right.
 */
function Bud({ stuff, outer }: { stuff: Stuff; outer: -1 | 1 }) {
  return (
    <group>
      <mesh geometry={stuff.budHead} material={stuff.glossy} scale={[0.072, 0.056, 0.085]} castShadow />
      <mesh geometry={stuff.tip} material={stuff.tipMat} position={[outer * 0.064, 0.004, -0.028]} scale={[0.056, 0.05, 0.062]} castShadow />
      <mesh geometry={stuff.mic} material={stuff.grilleMat} position={[-outer * 0.02, 0.0555, -0.045]} rotation={[-Math.PI / 2, 0, 0]} />
      <group position={[-outer * 0.01, -0.004, 0.125]}>
        <mesh geometry={stuff.stem} material={stuff.glossy} castShadow />
        <mesh geometry={stuff.pill} material={stuff.pillMat} position={[0, 0.0205, -0.012]} />
      </group>
    </group>
  )
}

/** Start the music when the case opens, stop it when it closes (a plain function: it mutates the shared stop handle). */
function syncMusic(stop: RefObject<(() => void) | null>, open: boolean) {
  if (open && !stop.current) stop.current = startMusic()
  else if (!open && stop.current) {
    stop.current()
    stop.current = null
  }
}

/** Ease the lid open or shut (a plain function: it runs every frame and mutates shared state). */
function stepLid(state: { value: number; target: number }, lid: THREE.Group | null, dt: number) {
  state.value += (state.target - state.value) * (1 - Math.exp(-dt * 7))
  if (Math.abs(state.target - state.value) < 0.001) state.value = state.target
  if (lid) lid.rotation.x = -OPEN * state.value * (1 + 0.04 * Math.sin(state.value * Math.PI)) // a hair of overshoot as it swings
}

export default function EarbudsCase({ env }: { env: THREE.Texture }) {
  const lid = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const lidState = useRef({ value: 0, target: 0 })
  const stopMusic = useRef<(() => void) | null>(null)
  const stuff = useMemo(() => makeStuff(env), [env])
  useEffect(() => () => {
    stuff.sticker.dispose()
    Object.values(stuff).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [stuff])

  useEffect(() => () => stopMusic.current?.(), []) // silence on the way out

  useFrame((_, dt) => {
    stepLid(lidState.current, lid.current, Math.min(dt, 0.1))
    if (light.current) light.current.intensity = 4 * lidState.current.value // a small light inside, so the earbuds are clear
  })

  // a click opens or closes the lid, where the case lies
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    lidState.current.target = lidState.current.target > 0.5 ? 0 : 1
    const open = lidState.current.target === 1
    playCase(open)
    syncMusic(stopMusic, open) // the earbuds play while the case is open
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group name="EarbudsCase" position={REST_POS} rotation={[0, REST_YAW, 0]} scale={1.25} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      {/* the case: a red silicone shell round a dark tray with a small oval button and a status light */}
      <mesh name="CaseBody" geometry={stuff.body} material={stuff.silicone} castShadow receiveShadow />
      <mesh geometry={stuff.tray} material={stuff.inner} position={[0, 0.12, 0]} />
      <mesh geometry={stuff.ring} material={stuff.recessMat} position={[0, 0.1405, 0.172]} />
      <mesh geometry={stuff.button} material={stuff.buttonMat} position={[0, 0.1435, 0.172]} />
      <mesh geometry={stuff.led} material={stuff.ledMat} position={[0.092, 0.1425, 0.172]} rotation={[-Math.PI / 2, 0, 0]} />
      {/* dark moulded wells the earbuds lie in, one under each: an oval round the head, a narrow one along the stem */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={stuff.recess} material={stuff.recessMat} position={[s * 0.108, 0.1402, -0.075]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.108, 0.098, 1]} />
          <mesh geometry={stuff.recess} material={stuff.recessMat} position={[s * 0.078, 0.1402, 0.035]} rotation={[-Math.PI / 2, 0, -s * 0.25]} scale={[0.036, 0.135, 1]} />
        </group>
      ))}

      {/* the earbuds, as in the render: heads at the back, ear tips outward, stems running down and in toward the button, a V */}
      <group position={[-0.1, 0.178, -0.085]} rotation={[0.16, 0.25, 0]}>
        <Bud stuff={stuff} outer={-1} />
      </group>
      <group position={[0.1, 0.178, -0.085]} rotation={[0.16, -0.25, 0]}>
        <Bud stuff={stuff} outer={1} />
      </group>
      <pointLight ref={light} position={[0, 0.55, 0.3]} intensity={0} distance={2} decay={2} color="#ffffff" />

      {/* the loop: a red tab at the back corner and a black wire ring through it */}
      <mesh geometry={stuff.tab} material={stuff.silicone} position={[W / 2 + 0.02, 0.1, -0.12]} />
      <mesh geometry={stuff.loop} material={stuff.wire} position={[W / 2 + 0.035, 0.19, -0.12]} rotation={[0, Math.PI / 2, 0]} castShadow />

      {/* the lid, hinged along the back edge */}
      <group ref={lid} position={[0, BODY_H, -D / 2 + 0.02]}>
        <group position={[0, 0, D / 2 - 0.02]}>
          <mesh name="CaseLid" geometry={stuff.lid} material={stuff.silicone} castShadow receiveShadow />
          <mesh geometry={stuff.liner} material={stuff.linerMat} position={[0, 0.0065, 0]} />
          <mesh geometry={stuff.stickerPlane} material={stuff.stickerMat} position={[0, LID_H + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      </group>
    </group>
  )
}
