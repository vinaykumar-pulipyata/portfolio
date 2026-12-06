import { useEffect, useMemo, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas, seeded } from '../shared/canvas'
import Curtains from './Curtains'
import type { CurtainState } from './curtainState'
import { drawSky, SKY_H, SKY_W } from './sky'
import { LEFT_X, WALL_X, WALL_Z } from './wallConst'

// ---- the room, in scene units (1 unit = 100 mm). The desk stands in the right corner of it. ----
const FLOOR_Y = -7.5
const T = 0.3 // wall thickness
const WIN = { x: 0, y0: 0.8, y1: 2.9, w: 3.6 } // the window opening in the back wall
const FRAME = 0.1 // frame bar width

const box = (x0: number, x1: number, y0: number, y1: number): { size: [number, number, number]; pos: [number, number, number] } => ({
  size: [x1 - x0, y1 - y0, T],
  pos: [(x0 + x1) / 2, (y0 + y1) / 2, WALL_Z - T / 2],
})

/** Fine plaster: a faint, even grain used as a bump map, so the paint catches the light a little instead of reading as flat colour. */
function plasterBump(): THREE.CanvasTexture {
  const c = canvas(256, 256)
  const ctx = c.getContext('2d')!
  const rand = seeded(5)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 5000; i++) {
    const v = 110 + Math.floor(rand() * 50)
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(10, 6)
  return t
}

/** Redraw the sky (a plain function, so the component never mutates its values). */
function refreshSky(ctx: CanvasRenderingContext2D, tex: THREE.CanvasTexture) {
  drawSky(ctx, new Date())
  tex.needsUpdate = true
}

/** Back wall (with the window opening), right wall, floor, the window with its frame, glass and sky, and the curtains. */
export default function Room({ env, curtains }: { env: THREE.Texture; curtains: RefObject<CurtainState> }) {
  const stuff = useMemo(() => {
    const c = canvas(SKY_W, SKY_H)
    const ctx = c.getContext('2d')!
    const sky = new THREE.CanvasTexture(c)
    sky.colorSpace = THREE.SRGBColorSpace
    sky.anisotropy = 4
    const bump = plasterBump()
    const fh = WIN.y1 - WIN.y0
    const bar = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 2, 0.012)
    return {
      ctx,
      sky,
      bump,
      wall: new THREE.MeshStandardMaterial({ color: '#8d968d', roughness: 0.9, metalness: 0, bumpMap: bump, bumpScale: 0.6, envMap: env, envMapIntensity: 0.25 }),
      floor: new THREE.MeshStandardMaterial({ color: '#2b221b', roughness: 0.8, metalness: 0 }),
      frame: new THREE.MeshPhysicalMaterial({ color: '#ebe7dd', roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.6 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, envMap: env, envMapIntensity: 1.4 }),
      latch: new THREE.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.28, metalness: 1, envMap: env, envMapIntensity: 1 }),
      barH: bar(WIN.w, FRAME, T + 0.04),
      barV: bar(FRAME, fh, T + 0.04),
      mullion: bar(0.06, fh - 2 * FRAME, 0.08),
      transom: bar(WIN.w - 2 * FRAME, 0.06, 0.08),
      sill: bar(WIN.w + 0.5, 0.08, 0.5),
      handle: bar(0.04, 0.22, 0.04),
      pane: new THREE.PlaneGeometry(WIN.w - 2 * FRAME, fh - 2 * FRAME),
      skyPlane: new THREE.PlaneGeometry(WIN.w + 0.4, fh + 0.4),
    }
  }, [env])

  // the sky follows the clock: draw now, then every 30 s
  useEffect(() => {
    refreshSky(stuff.ctx, stuff.sky)
    const id = setInterval(() => refreshSky(stuff.ctx, stuff.sky), 30000)
    return () => clearInterval(id)
  }, [stuff])
  useEffect(() => () => {
    stuff.sky.dispose()
    stuff.bump.dispose()
    ;[stuff.wall, stuff.floor, stuff.frame, stuff.glass, stuff.latch, stuff.barH, stuff.barV, stuff.mullion, stuff.transom, stuff.sill, stuff.handle, stuff.pane, stuff.skyPlane].forEach((m) => m.dispose())
  }, [stuff])

  const x0 = WIN.x - WIN.w / 2
  const x1 = WIN.x + WIN.w / 2
  const wallPieces = [
    box(LEFT_X - 0.2, x0, FLOOR_Y, 9), // left of the window
    box(x1, 4.9, FLOOR_Y, 9), // right of it
    box(x0, x1, FLOOR_Y, WIN.y0), // below
    box(x0, x1, WIN.y1, 9), // above
  ]
  const fh = WIN.y1 - WIN.y0
  const mid = (WIN.y0 + WIN.y1) / 2
  const fz = WALL_Z - T / 2

  return (
    <group name="Room">
      {wallPieces.map((b, i) => (
        <mesh key={i} name="BackWall" position={b.pos} material={stuff.wall} receiveShadow>
          <boxGeometry args={b.size} />
        </mesh>
      ))}
      <mesh name="RightWall" position={[WALL_X, (FLOOR_Y + 9) / 2, 5.5]} rotation={[0, -Math.PI / 2, 0]} material={stuff.wall} receiveShadow>
        <planeGeometry args={[17, 9 - FLOOR_Y]} />
      </mesh>
      <mesh name="LeftWall" position={[LEFT_X, (FLOOR_Y + 9) / 2, 5.5]} rotation={[0, Math.PI / 2, 0]} material={stuff.wall} receiveShadow>
        <planeGeometry args={[17, 9 - FLOOR_Y]} />
      </mesh>
      <mesh name="Floor" position={[0, FLOOR_Y, 6]} rotation={[-Math.PI / 2, 0, 0]} material={stuff.floor}>
        <planeGeometry args={[40, 40]} />
      </mesh>

      {/* the sky, just behind the opening, and the glass in front of it */}
      <mesh name="Sky" geometry={stuff.skyPlane} position={[WIN.x, mid, WALL_Z - T - 0.02]}>
        <meshBasicMaterial map={stuff.sky} toneMapped={false} />
      </mesh>
      <mesh name="WindowGlass" geometry={stuff.pane} material={stuff.glass} position={[WIN.x, mid, fz + 0.03]} renderOrder={2} />

      {/* window frame: rounded outer bars, a centre mullion and a transom, a latch, and a sill that sticks out */}
      <group name="WindowFrame" position={[WIN.x, mid, fz]}>
        <mesh geometry={stuff.barH} material={stuff.frame} position={[0, fh / 2 - FRAME / 2, 0]} castShadow />
        <mesh geometry={stuff.barH} material={stuff.frame} position={[0, -fh / 2 + FRAME / 2, 0]} castShadow />
        <mesh geometry={stuff.barV} material={stuff.frame} position={[-WIN.w / 2 + FRAME / 2, 0, 0]} />
        <mesh geometry={stuff.barV} material={stuff.frame} position={[WIN.w / 2 - FRAME / 2, 0, 0]} />
        <mesh geometry={stuff.mullion} material={stuff.frame} />
        <mesh geometry={stuff.transom} material={stuff.frame} position={[0, fh * 0.12, 0]} />
        <mesh geometry={stuff.handle} material={stuff.latch} position={[0.09, -0.15, 0.1]} />
      </group>
      <mesh name="Sill" geometry={stuff.sill} material={stuff.frame} position={[WIN.x, WIN.y0 - 0.04, WALL_Z + 0.1]} castShadow receiveShadow />

      <Curtains env={env} state={curtains} />
    </group>
  )
}
