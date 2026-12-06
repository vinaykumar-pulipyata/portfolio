import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { stepLed, toggleLed, type LedState } from './ledState'
import { LEFT_X } from './wallConst'

// A round LED light on the left wall, (1 unit = 100 mm) (1 unit = 100 mm).
const DISC = { y: 2.4, z: -1.5, r: 0.27, d: 0.06 }

/** Apply the light's brightness to its glow and its light (a plain function: it runs every frame). */
function applyLed(v: number, diffuser: THREE.MeshBasicMaterial, light: THREE.PointLight | null, wash: THREE.PointLight | null, room: THREE.PointLight | null) {
  diffuser.color.setRGB(0.16 + 0.84 * v, 0.14 + 0.8 * v, 0.1 + 0.68 * v) // warm white; faintly lit even when off, like a real diffuser
  if (light) light.intensity = 24 * v
  if (room) room.intensity = 30 * v
  if (wash) wash.intensity = 16 * v
}

/**
 * An LED disc: an aluminium housing and bezel with a frosted diffuser, and warm lights that wash the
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
      diffuser: new THREE.CircleGeometry(DISC.r - 0.045, 64),
      screw: new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12),
      alu: new THREE.MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.34, metalness: 1, envMap: env, envMapIntensity: 1 }),
      glow: new THREE.MeshBasicMaterial({ color: '#2a2418', toneMapped: false }),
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
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }
  const x = LEFT_X + DISC.d / 2 + 0.005

  return (
    <group name="WallLed" position={[x, DISC.y, DISC.z]} rotation={[0, Math.PI / 2, 0]} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      <mesh name="LedHousing" geometry={stuff.housing} material={stuff.alu} rotation={[Math.PI / 2, 0, 0]} castShadow />
      <mesh geometry={stuff.bezel} material={stuff.alu} position={[0, 0, DISC.d / 2]} />
      <mesh name="LedDiffuser" geometry={stuff.diffuser} material={stuff.glow} position={[0, 0, DISC.d / 2 + 0.002]} />
      {/* the light: one just in front of the disc, a softer one further out to wash the wall and the room */}
      <pointLight ref={light} position={[0.1, 0, 0.35]} intensity={0} distance={7} decay={2} color="#ffe2b8" />
      <pointLight ref={wash} position={[0.1, 0.1, 1.3]} intensity={0} distance={9} decay={2} color="#ffe9cf" />
      {/* and one out in the room, so the whole room brightens, not only the wall */}
      <pointLight ref={room} position={[0.4, 0.8, 3.2]} intensity={0} distance={16} decay={2} color="#ffeed6" />
    </group>
  )
}
