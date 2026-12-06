import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { playSwitch } from '../shared/sound'
import { stepLed, toggleLed, type LedState } from './ledState'
import { WALL_Z } from './wallConst'

// A round LED light at the top left of the wall behind the desk, (1 unit = 100 mm) (1 unit = 100 mm).
const DISC = { x: -4.9, y: 3.85, r: 0.5, d: 0.07 }

/** Apply the light's brightness to its glow and its light (a plain function: it runs every frame). */
function applyLed(v: number, diffuser: THREE.MeshBasicMaterial, light: THREE.PointLight | null, wash: THREE.PointLight | null, room: THREE.PointLight | null) {
  diffuser.color.setScalar(0.3 + 0.7 * v) // pure white; faintly lit even when off, like a real diffuser
  if (light) light.intensity = 80 * v
  if (room) room.intensity = 110 * v
  if (wash) wash.intensity = 45 * v
}

/**
 * An LED disc: an aluminium housing and bezel with a frosted diffuser, and white lights that wash the
 * wall and fill the room. It comes on by itself when it gets dark; click it to switch it.
 */
export default function WallLed({ env, state }: { env: THREE.Texture; state: RefObject<LedState> }) {
  const light = useRef<THREE.PointLight>(null)
  const wash = useRef<THREE.PointLight>(null)
  const room = useRef<THREE.PointLight>(null)

  const stuff = useMemo(
    () => ({
      housing: new THREE.CylinderGeometry(DISC.r, DISC.r, DISC.d, 64), // a puck, its axis turned to face out of the wall
      bezel: new THREE.TorusGeometry(DISC.r - 0.01, 0.018, 12, 64),
      diffuser: new THREE.RingGeometry(DISC.r * 0.58, DISC.r - 0.06, 64),
      screw: new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12),
      alu: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.4, metalness: 0.75, envMap: env, envMapIntensity: 0.9 }), // a matte black housing, the ring is the light
      glow: new THREE.MeshBasicMaterial({ color: '#4d4d4d', toneMapped: false }),
    }),
    [env],
  )
  useEffect(() => () => Object.values(stuff).forEach((x) => x.dispose()), [stuff])

  useFrame((_, dt) => {
    stepLed(state.current, Math.min(dt, 0.1))
    applyLed(state.current.value, stuff.glow, light.current, wash.current, room.current)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    toggleLed(state)
    playSwitch(state.current.manual === true) // the click you hear is the new state: on or off
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }
  const z = WALL_Z + DISC.d / 2 + 0.005

  return (
    <group name="WallLed" position={[DISC.x, DISC.y, z]} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      <mesh name="LedHousing" geometry={stuff.housing} material={stuff.alu} rotation={[Math.PI / 2, 0, 0]} castShadow />
      <mesh geometry={stuff.bezel} material={stuff.alu} position={[0, 0, DISC.d / 2]} />
      <mesh name="LedDiffuser" geometry={stuff.diffuser} material={stuff.glow} position={[0, 0, DISC.d / 2 + 0.002]} />
      {/* the light: one just in front of the disc, a softer one further out to wash the wall and the room */}
      <pointLight ref={light} position={[0.1, 0, 0.35]} intensity={0} distance={7} decay={2} color="#ffffff" />
      <pointLight ref={wash} position={[0.1, 0.1, 1.3]} intensity={0} distance={9} decay={2} color="#ffffff" />
      {/* and one out in the room, so the whole room brightens, not only the wall */}
      <pointLight ref={room} position={[0.4, 0.8, 5.5]} intensity={0} distance={20} decay={2} color="#ffffff" />
    </group>
  )
}
