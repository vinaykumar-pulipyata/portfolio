import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { floorTexture } from '../desk/textures'
import { canvas, seeded } from '../shared/canvas'
import { useFrame } from '@react-three/fiber'
import Curtains from './Curtains'
import type { CurtainState } from './curtainState'
import { syncAmbience, type AmbienceKind } from '../shared/sound'
import { skyAt } from './sky'
import { applySky, createSkyMaterial, tickSky } from './skyShader'
import { CEILING, FLOOR_Y, FRONT_Z, LEFT_X, WALL_X, WALL_Z, WIN_BOTTOM, WIN_TOP, WIN_W, WIN_Z } from './wallConst'

// ---- the room, in scene units (1 unit = 100 mm). The desk stands in the right corner of it. ----
const T = 0.3 // wall thickness
const WIN = { x: 0, y0: WIN_BOTTOM, y1: WIN_TOP, w: WIN_W } // the window opening, in the window wall's own frame (see WindowWall below)
const FRAME = 0.22 // frame bar width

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

/** Paint is never evenly glossy: broad, faint patches of slightly different roughness that tile without a seam. Data, not colour. */
function plasterRoughness(): THREE.CanvasTexture {
  const S = 128
  const c = canvas(S, S)
  const ctx = c.getContext('2d')!
  const rand = seeded(11)
  ctx.fillStyle = 'rgb(232,232,232)'
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 26; i++) {
    const x = rand() * S
    const y = rand() * S
    const r = 14 + rand() * 30
    const v = rand() < 0.5 ? 204 : 255
    // drawn at nine offsets, so a patch that crosses an edge continues on the other side
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
        g.addColorStop(0, `rgba(${v},${v},${v},0.5)`)
        g.addColorStop(1, `rgba(${v},${v},${v},0)`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, S, S)
      }
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(10, 7)
  return t
}

/** What can be heard outside at this moment: crickets at night, sparrows from first light until late morning, otherwise nothing. */
function soundsOutside(date: Date): AmbienceKind | null {
  const s = skyAt(date)
  if (s.night > 0.5) return 'night'
  return s.hour >= 4.5 && s.hour < 11 && s.sun > -0.15 ? 'morning' : null
}

/** Back wall (with the window opening), right wall, floor, the window with its frame, glass and sky, and the curtains. */
export default function Room({ env, curtains, windowLook }: { env: THREE.Texture; curtains: RefObject<CurtainState>; windowLook: RefObject<number> }) {
  const stuff = useMemo(() => {
    const sky = createSkyMaterial()
    const bump = plasterBump()
    const patchy = plasterRoughness()
    const planks = floorTexture()
    planks.repeat.set((WALL_X - LEFT_X) / 4.8, (FRONT_Z - WALL_Z) / 4.8) // each tile is four boards wide
    const fh = WIN.y1 - WIN.y0
    const bar = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 2, 0.012)
    return {
      sky,
      bump,
      patchy,
      wall: new THREE.MeshStandardMaterial({ color: '#b3b0a7', roughness: 1, roughnessMap: patchy, metalness: 0, bumpMap: bump, bumpScale: 0.6, envMap: env, envMapIntensity: 0.25 }),
      planks,
      floor: new THREE.MeshPhysicalMaterial({ map: planks, bumpMap: planks, bumpScale: 0.3, roughness: 0.55, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5, envMap: env, envMapIntensity: 0.35 }), // a light oak floor, so the space under the desk is not a dark pit
      skirting: new THREE.MeshStandardMaterial({ color: '#d9d6cd', roughness: 0.5, metalness: 0 }),
      frame: new THREE.MeshPhysicalMaterial({ color: '#ebe7dd', roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.6 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, envMap: env, envMapIntensity: 1.4 }),
      latch: new THREE.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.28, metalness: 1, envMap: env, envMapIntensity: 1 }),
      barH: bar(WIN.w, FRAME, T + 0.04),
      barV: bar(FRAME, fh, T + 0.04),
      mullion: bar(0.14, fh - 2 * FRAME, 0.16),
      transom: bar(WIN.w - 2 * FRAME, 0.06, 0.08),
      sill: bar(WIN.w + 0.8, 0.14, 0.9),
      handle: bar(0.1, 0.5, 0.1),
      pane: new THREE.PlaneGeometry(WIN.w - 2 * FRAME, fh - 2 * FRAME),
      skyPlane: new THREE.PlaneGeometry(WIN.w + 0.4, fh + 0.4),
    }
  }, [env])

  // the sky follows the clock: aim it now, then every 20 s (the sun moves a tenth of a degree in that time)
  useEffect(() => {
    applySky(stuff.sky, new Date())
    const id = setInterval(() => applySky(stuff.sky, new Date()), 20000)
    return () => clearInterval(id)
  }, [stuff])
  const outside = useRef<AmbienceKind | null>(null)
  const lastCheck = useRef(0)
  useFrame((state) => {
    tickSky(stuff.sky, state.clock.elapsedTime) // the stars twinkle and the clouds drift
    // the sounds outside: crickets and fireflies at night, sparrows in the morning; only when you have turned toward the window and
    // the curtains are open. How far you have turned and how far the curtains are open set the volume.
    const t = state.clock.elapsedTime
    if (t - lastCheck.current > 4) {
      lastCheck.current = t
      outside.current = soundsOutside(new Date())
    }
    const listening = curtains.current.target > 0.5 && windowLook.current > 0.1
    syncAmbience(listening ? outside.current : null, curtains.current.value * windowLook.current)
  })
  useEffect(() => () => syncAmbience(null, 0), [])

  useEffect(() => () => {
    stuff.sky.dispose() // the sky is a shader material
    stuff.bump.dispose()
    stuff.patchy.dispose()
    stuff.planks.dispose()
    ;[stuff.wall, stuff.floor, stuff.skirting, stuff.frame, stuff.glass, stuff.latch, stuff.barH, stuff.barV, stuff.mullion, stuff.transom, stuff.sill, stuff.handle, stuff.pane, stuff.skyPlane].forEach((m) => m.dispose())
  }, [stuff])

  const x0 = WIN.x - WIN.w / 2
  const x1 = WIN.x + WIN.w / 2
  // The window wall is the right wall. It is built in its own frame (as if it were a back wall: x along it, z out of it), then turned into place.
  const wallPieces = [
    box(WALL_Z - 0.3 - WIN_Z, x0, FLOOR_Y, CEILING), // from the back wall to the window
    box(x1, FRONT_Z - WIN_Z, FLOOR_Y, CEILING), // from the window to the front wall
    box(x0, x1, FLOOR_Y, WIN.y0), // below
    box(x0, x1, WIN.y1, CEILING), // above
  ]
  const fh = WIN.y1 - WIN.y0
  const mid = (WIN.y0 + WIN.y1) / 2
  const fz = WALL_Z - T / 2

  return (
    <group name="Room">
      <mesh name="BackWall" position={[(LEFT_X - 0.2 + WALL_X + 0.3) / 2, (FLOOR_Y + CEILING) / 2, WALL_Z - T / 2]} material={stuff.wall} castShadow receiveShadow>
        <boxGeometry args={[WALL_X + 0.3 - (LEFT_X - 0.2), CEILING - FLOOR_Y, T]} />
      </mesh>
      <mesh name="LeftWall" position={[LEFT_X, (FLOOR_Y + CEILING) / 2, (FRONT_Z + WALL_Z) / 2]} rotation={[0, Math.PI / 2, 0]} material={stuff.wall} receiveShadow>
        <planeGeometry args={[FRONT_Z - WALL_Z, CEILING - FLOOR_Y]} />
      </mesh>
      <mesh name="FrontWall" position={[(LEFT_X + WALL_X) / 2, (FLOOR_Y + CEILING) / 2, FRONT_Z]} rotation={[0, Math.PI, 0]} material={stuff.wall}>
        <planeGeometry args={[WALL_X - LEFT_X, CEILING - FLOOR_Y]} />
      </mesh>
      {/* skirting boards where the walls meet the floor */}
      {[
        { pos: [(LEFT_X + WALL_X) / 2, FLOOR_Y + 0.45, WALL_Z + 0.06], size: [WALL_X - LEFT_X, 0.9, 0.12] },
        { pos: [(LEFT_X + WALL_X) / 2, FLOOR_Y + 0.45, FRONT_Z - 0.06], size: [WALL_X - LEFT_X, 0.9, 0.12] },
        { pos: [LEFT_X + 0.06, FLOOR_Y + 0.45, (WALL_Z + FRONT_Z) / 2], size: [0.12, 0.9, FRONT_Z - WALL_Z] },
        { pos: [WALL_X - 0.06, FLOOR_Y + 0.45, (WALL_Z + FRONT_Z) / 2], size: [0.12, 0.9, FRONT_Z - WALL_Z] },
      ].map((b, i) => (
        <mesh key={i} name="Skirting" position={b.pos as [number, number, number]} material={stuff.skirting} receiveShadow>
          <boxGeometry args={b.size as [number, number, number]} />
        </mesh>
      ))}
      <mesh name="Ceiling" position={[(LEFT_X + WALL_X) / 2, CEILING, (FRONT_Z + WALL_Z) / 2]} rotation={[Math.PI / 2, 0, 0]} material={stuff.wall}>
        <planeGeometry args={[WALL_X - LEFT_X, FRONT_Z - WALL_Z]} />
      </mesh>
      <mesh name="Floor" position={[(LEFT_X + WALL_X) / 2, FLOOR_Y, (FRONT_Z + WALL_Z) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={stuff.floor}>
        <planeGeometry args={[WALL_X - LEFT_X, FRONT_Z - WALL_Z]} />
      </mesh>

      {/* the right wall, with the window: wall pieces, sky, glass, frame, sill and curtains */}
      <group name="WindowWall" position={[WALL_X + WALL_Z, 0, WIN_Z]} rotation={[0, -Math.PI / 2, 0]}>
      {wallPieces.map((b, i) => (
        <mesh key={i} name="RightWall" position={b.pos} material={stuff.wall} castShadow receiveShadow>
          <boxGeometry args={b.size} />
        </mesh>
      ))}
      {/* the sky, just behind the opening, and the glass in front of it */}
      <mesh name="Sky" geometry={stuff.skyPlane} position={[WIN.x, mid, WALL_Z - T - 0.02]}>
        <primitive object={stuff.sky} attach="material" />
      </mesh>
      <mesh name="WindowGlass" geometry={stuff.pane} material={stuff.glass} position={[WIN.x, mid, fz + 0.03]} renderOrder={2} />

      {/* window frame: rounded outer bars, a centre mullion and a transom, a latch, and a sill that sticks out */}
      <group name="WindowFrame" position={[WIN.x, mid, fz]}>
        <mesh geometry={stuff.barH} material={stuff.frame} position={[0, fh / 2 - FRAME / 2, 0]} castShadow />
        <mesh geometry={stuff.barH} material={stuff.frame} position={[0, -fh / 2 + FRAME / 2, 0]} castShadow />
        <mesh geometry={stuff.barV} material={stuff.frame} position={[-WIN.w / 2 + FRAME / 2, 0, 0]} />
        <mesh geometry={stuff.barV} material={stuff.frame} position={[WIN.w / 2 - FRAME / 2, 0, 0]} />
        <mesh geometry={stuff.mullion} material={stuff.frame} />
        <mesh geometry={stuff.handle} material={stuff.latch} position={[0.25, -0.2, 0.18]} />
      </group>
      <mesh name="Sill" geometry={stuff.sill} material={stuff.frame} position={[WIN.x, WIN.y0 - 0.07, WALL_Z + 0.3]} castShadow receiveShadow />

      <Curtains env={env} state={curtains} />
      </group>
    </group>
  )
}
