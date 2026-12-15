import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { stepCurtains, toggleCurtains, type CurtainState } from './curtainState'
import { WALL_Z, WIN_BOTTOM, WIN_TOP, WIN_W } from './wallConst'

// ---- spec, in scene units (1 unit = 100 mm) ----
const ROD_Y = WIN_TOP + 0.32
const ROD_Z = WALL_Z + 0.42
const OUTER = WIN_W / 2 + 0.55 // x of the outer edge of each panel
const ROD_HALF = OUTER + 0.2 // half the rod length
const PANEL_W = OUTER + 0.05 // each panel, fully spread: the two meet in the middle with a little overlap
const PANEL_H = ROD_Y - 0.05 - (WIN_BOTTOM - 0.3) // from the rod down to just below the sill
const BUNCH = 0.2 // how wide a panel is, relative to spread, when the curtain is drawn aside

/** Gathered linen: sine pleats that are a little deeper toward the hem, and a hem that is not perfectly straight. */
function curtainGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(PANEL_W, PANEL_H, Math.round(PANEL_W * 22), 60)
  geo.translate(PANEL_W / 2, -PANEL_H / 2, 0) // hangs from the origin, spreading toward +x
  const pos = geo.attributes.position
  const pitch = 0.32 // the width of one pleat
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const t = -y / PANEL_H // 0 at the rail, 1 at the hem
    const amp = 0.055 * (0.8 + 0.5 * t)
    const fold = Math.sin((x / pitch) * Math.PI * 2 + Math.sin(x * 2.3) * 0.25)
    pos.setZ(i, amp * fold + 0.012 * Math.sin(x * 11 + y * 3))
    pos.setY(i, y + 0.035 * t * t * Math.sin(x * 5.1)) // uneven hem
  }
  geo.computeVertexNormals()
  return geo
}

const setPanel = (m: THREE.Mesh, value: number) => {
  m.scale.set(1 - (1 - BUNCH) * value, 1, 1 + 1.7 * value) // narrower and deeper pleats as it bunches
}

/**
 * A pair of linen curtains on a rod in front of the window. Click a curtain (or the window) to
 * draw them closed; click again to draw them open. They start open, so the sky shows.
 */
export default function Curtains({ env, state }: { env: THREE.Texture; state: RefObject<CurtainState> }) {
  const left = useRef<THREE.Mesh>(null)
  const right = useRef<THREE.Mesh>(null)

  const stuff = useMemo(
    () => ({
      panel: curtainGeometry(),
      rod: new THREE.CylinderGeometry(0.03, 0.03, ROD_HALF * 2, 24),
      finial: new THREE.SphereGeometry(0.075, 24, 16),
      cap: new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24),
      bracket: new THREE.CylinderGeometry(0.018, 0.018, WALL_Z * -1 + ROD_Z, 12),
      cloth: new THREE.MeshPhysicalMaterial({
        color: '#d3c8b2',
        roughness: 0.92,
        metalness: 0,
        sheen: 0.7,
        sheenColor: new THREE.Color('#fff1d6'),
        sheenRoughness: 0.45,
        side: THREE.DoubleSide,
        envMap: env,
        envMapIntensity: 0.25,
      }),
      metal: new THREE.MeshStandardMaterial({ color: '#2b2824', roughness: 0.32, metalness: 1, envMap: env, envMapIntensity: 1 }),
    }),
    [env],
  )
  useEffect(() => () => Object.values(stuff).forEach((x) => x.dispose()), [stuff])

  // keyboard: C draws them
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) toggleCurtains(state)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state])

  useFrame((_, dt) => {
    stepCurtains(state.current, Math.min(dt, 0.1))
    if (left.current) setPanel(left.current, state.current.value)
    if (right.current) setPanel(right.current, state.current.value)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    toggleCurtains(state)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group name="Curtains" onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      {/* rod, finials and wall brackets */}
      <mesh name="CurtainRod" geometry={stuff.rod} material={stuff.metal} position={[0, ROD_Y, ROD_Z]} rotation={[0, 0, Math.PI / 2]} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={stuff.finial} material={stuff.metal} position={[s * (ROD_HALF + 0.06), ROD_Y, ROD_Z]} />
          <mesh geometry={stuff.cap} material={stuff.metal} position={[s * (ROD_HALF - 0.02), ROD_Y, ROD_Z]} rotation={[0, 0, Math.PI / 2]} />
        </group>
      ))}
      {[-OUTER * 0.85, 0, OUTER * 0.85].map((x) => (
        <mesh key={x} geometry={stuff.bracket} material={stuff.metal} position={[x, ROD_Y, (WALL_Z + ROD_Z) / 2]} rotation={[Math.PI / 2, 0, 0]} />
      ))}

      {/* the two panels: hung from the rod, outer edges fixed, inner edges drawn across */}
      <mesh ref={left} name="CurtainLeft" geometry={stuff.panel} material={stuff.cloth} position={[-OUTER, ROD_Y - 0.05, ROD_Z + 0.05]} castShadow receiveShadow />
      <mesh ref={right} name="CurtainRight" geometry={stuff.panel} material={stuff.cloth} position={[OUTER, ROD_Y - 0.05, ROD_Z + 0.09]} rotation={[0, Math.PI, 0]} castShadow receiveShadow />

      {/* an invisible pane over the window, so clicking the window works when the curtains are drawn aside */}
      <mesh name="CurtainHit" position={[0, ROD_Y - PANEL_H / 2, ROD_Z + 0.02]}>
        <planeGeometry args={[OUTER * 2, PANEL_H]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
