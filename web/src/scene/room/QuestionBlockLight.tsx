import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { createQuestionBlock, disposeQuestionBlock } from '../../questionBlock/questionBlock'
import { canvas } from '../shared/canvas'
import { playBump, playCoin } from '../shared/sound'
import { stepLed, toggleLed, type LedState } from './ledState'
import { WALL_Z } from './wallConst'

// The classic question block (see src/questionBlock), fixed to the wall as a light. It comes on by itself when it gets
// dark: its pixel-art faces glow and it lights the wall and the room. Click it and it bumps (up and back, like a block hit
// from below), drops a coin's chime and switches. 11 cm on a side.
const S = 1.1
const BUMP = 0.28 // seconds for the bump
const POS = new THREE.Vector3(-4.3, 3.6, WALL_Z + S / 2 + 0.02)

/** A soft round glow, for the halo the lit block throws on the wall. */
function haloTexture() {
  const c = canvas(128, 128)
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(252,207,0,0.9)')
  g.addColorStop(0.35, 'rgba(252,207,0,0.3)')
  g.addColorStop(1, 'rgba(252,207,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** The block's brightness and bump (a plain function: it runs every frame and mutates the scene objects). */
function stepBlock(g: THREE.Group, block: THREE.Mesh, halo: THREE.MeshBasicMaterial, v: number, bump: number, lights: (THREE.PointLight | null)[]) {
  for (const m of block.material as THREE.MeshStandardMaterial[]) m.emissiveIntensity = 0.1 + 0.85 * v // the picture glows
  halo.opacity = 0.65 * v
  const up = Math.sin(Math.PI * bump) // 0 to 1 and back over the bump
  g.position.set(POS.x, POS.y + 0.18 * up, POS.z)
  g.scale.set(1 + 0.04 * up, 1 - 0.03 * up, 1)
  const [near, wall, room] = lights
  if (near) near.intensity = 55 * v
  if (wall) wall.intensity = 28 * v
  if (room) room.intensity = 100 * v
}

export default function QuestionBlockLight({ state }: { state: RefObject<LedState> }) {
  const root = useRef<THREE.Group>(null)
  const near = useRef<THREE.PointLight>(null)
  const wall = useRef<THREE.PointLight>(null)
  const room = useRef<THREE.PointLight>(null)
  const bump = useRef(-1) // -1 still; -2 a click is waiting for the next frame; otherwise when the bump began
  const stuff = useMemo(() => {
    const halo = haloTexture()
    return {
      block: createQuestionBlock(S, true),
      halo,
      haloGeo: new THREE.PlaneGeometry(3.2, 3.2),
      haloMat: new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    }
  }, [])
  useEffect(() => () => {
    disposeQuestionBlock(stuff.block)
    stuff.halo.dispose()
    stuff.haloGeo.dispose()
    stuff.haloMat.dispose()
  }, [stuff])

  useFrame((frame, dt) => {
    const g = root.current
    if (!g) return
    stepLed(state.current, Math.min(dt, 0.1))
    if (bump.current === -2) bump.current = frame.clock.elapsedTime
    let p = 0
    if (bump.current >= 0) {
      p = (frame.clock.elapsedTime - bump.current) / BUMP
      if (p >= 1) {
        bump.current = -1
        p = 0
      }
    }
    stepBlock(g, stuff.block, stuff.haloMat, state.current.value, p, [near.current, wall.current, room.current])
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    toggleLed(state)
    bump.current = -2
    playBump()
    if (state.current.manual === true) playCoin() // switching on: a coin too
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group ref={root} name="QuestionBlockLight" position={POS} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      <mesh geometry={stuff.haloGeo} material={stuff.haloMat} position={[0, 0, -S / 2 - 0.012]} renderOrder={1} />
      <primitive object={stuff.block} castShadow receiveShadow />
      {/* light: one just in front, one washing the wall around it, one out in the room so the whole room brightens */}
      <pointLight ref={near} position={[0.1, -0.1, 0.9]} intensity={0} distance={7} decay={2} color="#fff0c8" />
      <pointLight ref={wall} position={[0.2, 0.2, 1.5]} intensity={0} distance={9} decay={2} color="#ffe9b0" />
      <pointLight ref={room} position={[0.6, -0.4, 5.5]} intensity={0} distance={20} decay={2} color="#ffffff" />
    </group>
  )
}
