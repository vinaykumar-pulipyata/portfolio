import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas } from '../shared/canvas'
import { slab } from '../shared/slab'
import { newPhoneSim, paintSensor, SCREEN_H, SCREEN_W, screenKey, stepPhone, type PhoneSim } from './phoneScan'

// An Android phone standing on a desk stand, leaning back and facing you: 150 x 72 x 8 mm (1 unit = 100 mm), a satin aluminium frame,
// black glass, a hole-punch camera, an earpiece slit, power and volume keys, and a screen showing the wallpaper. Local frame: the top of the phone points to -z (toward the wall).
const PW = 0.72
const PL = 1.5
const PT = 0.08
const SW = 0.66 // the visible screen
const SL = 1.42
const LEAN = (72 * Math.PI) / 180 // how far the phone is tipped up from lying flat
const PIVOT_Z = 0.3 // where its bottom edge rests, on the stand
const LIP_Y = 0.1 // the height of that edge above the desk


/** Paint the screen: the wallpaper filling it (cropped, not stretched), a status bar and the gesture bar. No clock. */
function paintScreen(ctx: CanvasRenderingContext2D, wallpaper: HTMLImageElement | null, sim: PhoneSim) {
  const W = SCREEN_W
  const H = SCREEN_H
  if (wallpaper) {
    const k = Math.max(W / wallpaper.width, H / wallpaper.height)
    const w = wallpaper.width * k
    const h = wallpaper.height * k
    ctx.drawImage(wallpaper, (W - w) / 2, (H - h) / 2, w, h)
  } else {
    // until the picture has loaded: a plain deep-blue gradient
    const g = ctx.createLinearGradient(0, 0, W * 0.6, H)
    g.addColorStop(0, '#0d2740')
    g.addColorStop(1, '#2b2f55')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  // a faint shade at the top and the bottom, so the status icons and the gesture bar read on any picture
  const top = ctx.createLinearGradient(0, 0, 0, 70)
  top.addColorStop(0, 'rgba(0,0,0,0.35)')
  top.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, W, 70)
  const bottom = ctx.createLinearGradient(0, H - 60, 0, H)
  bottom.addColorStop(0, 'rgba(0,0,0,0)')
  bottom.addColorStop(1, 'rgba(0,0,0,0.3)')
  ctx.fillStyle = bottom
  ctx.fillRect(0, H - 60, W, 60)
  // status icons: signal bars and a battery
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  for (let i = 0; i < 4; i++) ctx.fillRect(22 + i * 7, 40 - i * 4, 4, 6 + i * 4)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 2
  ctx.strokeRect(W - 56, 28, 30, 14)
  ctx.fillRect(W - 54, 30, 20, 10)
  ctx.fillRect(W - 25, 32, 3, 6)
  // the gesture bar
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.roundRect(W / 2 - 46, H - 24, 92, 5, 3)
  ctx.fill()
  paintSensor(ctx, sim) // the fingerprint sensor, and the scan and the refusal while the phone is held
}

/** Repaint the screen (a plain function, so the component never mutates its textures). */
function repaintScreen(ctx: CanvasRenderingContext2D, tex: THREE.CanvasTexture, wallpaper: HTMLImageElement | null, sim: PhoneSim) {
  paintScreen(ctx, wallpaper, sim)
  tex.needsUpdate = true
}

const release = (r: RefObject<boolean>) => {
  r.current = false
}
const pickUp = (r: RefObject<boolean>, others: RefObject<boolean>[]) => {
  others.forEach(release)
  r.current = true
}

/** Repaint when what the screen shows has changed (a plain function: it runs every frame and updates the texture). */
function refresh(stuff: { ctx: CanvasRenderingContext2D; screenTex: THREE.CanvasTexture }, wall: HTMLImageElement | null, sim: PhoneSim) {
  const key = screenKey(sim)
  if (key === sim.drawn) return
  sim.drawn = key
  repaintScreen(stuff.ctx, stuff.screenTex, wall, sim)
}

const REST_Z = -PL / 2

export default function Phone({ env, position, yaw, held, others }: { env: THREE.Texture; position: [number, number, number]; yaw: number; held: RefObject<boolean>; others: RefObject<boolean>[] }) {
  const lean = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const wall = useRef<HTMLImageElement | null>(null)
  const sim = useMemo(() => newPhoneSim(new THREE.Vector3(0, 0, REST_Z)), [])
  const stuff = useMemo(() => {
    const c = canvas(SCREEN_W, SCREEN_H)
    const ctx = c.getContext('2d')!
    const screenTex = new THREE.CanvasTexture(c)
    screenTex.colorSpace = THREE.SRGBColorSpace
    screenTex.anisotropy = 8
    // the screen: a rounded rectangle, with its UVs mapped to the picture
    const r = 0.085
    const s = new THREE.Shape()
    s.moveTo(-SW / 2 + r, -SL / 2)
    s.lineTo(SW / 2 - r, -SL / 2)
    s.absarc(SW / 2 - r, -SL / 2 + r, r, -Math.PI / 2, 0, false)
    s.lineTo(SW / 2, SL / 2 - r)
    s.absarc(SW / 2 - r, SL / 2 - r, r, 0, Math.PI / 2, false)
    s.lineTo(-SW / 2 + r, SL / 2)
    s.absarc(-SW / 2 + r, SL / 2 - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(-SW / 2, -SL / 2 + r)
    s.absarc(-SW / 2 + r, -SL / 2 + r, r, Math.PI, Math.PI * 1.5, false)
    const screen = new THREE.ShapeGeometry(s, 8)
    const pos = screen.attributes.position
    const uv = screen.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / SW + 0.5, pos.getY(i) / SL + 0.5)
    return {
      c,
      ctx,
      screenTex,
      screen,
      frame: slab({ w: PW, d: PL, h: PT, radius: 0.11, bevel: 0.03 }),
      glass: slab({ w: PW - 0.024, d: PL - 0.024, h: 0.012, radius: 0.098, bevel: 0.005 }),
      key: new RoundedBoxGeometry(0.014, 0.034, 0.14, 2, 0.006),
      cam: new THREE.CircleGeometry(0.014, 20),
      camRing: new THREE.RingGeometry(0.014, 0.019, 20),
      slit: new RoundedBoxGeometry(0.16, 0.002, 0.012, 2, 0.005),
      base: slab({ w: 0.86, d: 1.1, h: 0.05, radius: 0.12, bevel: 0.015 }),
      back: new RoundedBoxGeometry(0.44, 0.05, 1.12, 3, 0.02),
      lip: new RoundedBoxGeometry(0.62, 0.1, 0.1, 3, 0.03),
      foot: new RoundedBoxGeometry(0.1, 0.012, 0.1, 2, 0.005),
      standMat: new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.4, metalness: 0.8, envMap: env, envMapIntensity: 0.9 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.9, metalness: 0 }),
      frameMat: new THREE.MeshStandardMaterial({ color: '#a6adb6', roughness: 0.3, metalness: 1, envMap: env, envMapIntensity: 1 }),
      glassMat: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.4 }),
      screenMat: new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
      black: new THREE.MeshBasicMaterial({ color: '#000000' }),
      lens: new THREE.MeshStandardMaterial({ color: '#1b2a3a', roughness: 0.1, metalness: 0.9, envMap: env, envMapIntensity: 1 }),
    }
  }, [env])

  // the wallpaper: paint a plain screen now, then the picture as soon as it has loaded (a small JPEG, 87 kB)
  useEffect(() => {
    repaintScreen(stuff.ctx, stuff.screenTex, null, sim)
    const img = new Image()
    img.onload = () => {
      wall.current = img
      repaintScreen(stuff.ctx, stuff.screenTex, img, sim)
    }
    img.src = '/phone-wallpaper.jpg'
    return () => {
      img.onload = null
    }
  }, [stuff, sim])
  useEffect(() => () => {
    stuff.screenTex.dispose()
    Object.values(stuff).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [stuff])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') release(held)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held])

  useFrame((state, delta) => {
    if (!lean.current || !body.current) return
    if (held.current && others.some((o) => o.current)) release(held) // something else was picked up: put the phone back
    stepPhone(sim, body.current, lean.current, held.current, state.camera, state.clock.elapsedTime, Math.min(delta, 0.05))
    refresh(stuff, wall.current, sim)
  })

  // a click lifts the phone off its stand and has it scan; a click while it is held puts it back
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (held.current) release(held)
    else pickUp(held, others)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group name="AndroidPhone" position={position} rotation={[0, yaw, 0]}>
      {/* the stand: a flat base with rubber feet, a lip the phone rests on, and a back plate that holds it at an angle */}
      <mesh name="PhoneStandBase" geometry={stuff.base} material={stuff.standMat} position={[0, 0, 0.05]} castShadow receiveShadow />
      {[-0.3, 0.3].flatMap((x) => [-0.4, 0.5].map((z) => <mesh key={`${x}${z}`} geometry={stuff.foot} material={stuff.rubber} position={[x, 0.003, z]} />))}
      <mesh name="PhoneStandLip" geometry={stuff.lip} material={stuff.standMat} position={[0, 0.07, PIVOT_Z + 0.08]} castShadow />
      <group ref={lean} position={[0, LIP_Y, PIVOT_Z]} rotation={[LEAN, 0, 0]}>
        <mesh name="PhoneStandBack" geometry={stuff.back} material={stuff.standMat} position={[0, -0.05, -PL / 2 - 0.05]} castShadow />
        {/* the phone, bottom edge on the pivot */}
        <group ref={body} position={[0, 0, REST_Z]} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
        <mesh name="PhoneFrame" geometry={stuff.frame} material={stuff.frameMat} castShadow receiveShadow />
        <mesh name="PhoneGlass" geometry={stuff.glass} material={stuff.glassMat} position={[0, PT - 0.004, 0]} receiveShadow />
        <mesh name="PhoneScreen" geometry={stuff.screen} material={stuff.screenMat} position={[0, PT + 0.0085, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        {/* the hole-punch camera and the earpiece slit, at the top (toward the wall) */}
        <group position={[0, PT + 0.0095, -PL / 2 + 0.065]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={stuff.cam} material={stuff.black} />
          <mesh geometry={stuff.camRing} material={stuff.lens} position={[0, 0, 0.0004]} />
        </group>
        <mesh geometry={stuff.slit} material={stuff.black} position={[0, PT + 0.0085, -PL / 2 + 0.032]} />
        {/* power and volume keys on the right edge */}
        <mesh geometry={stuff.key} material={stuff.frameMat} position={[PW / 2 + 0.002, PT / 2, -0.3]} />
        <mesh geometry={stuff.key} material={stuff.frameMat} position={[PW / 2 + 0.002, PT / 2, -0.08]} scale={[1, 1, 1.4]} />
        </group>
      </group>
    </group>
  )
}
