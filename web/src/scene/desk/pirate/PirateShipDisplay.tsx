import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { syncOcean, carry, newCarry, release, newSim, toggle, poseShip, setCausticTime, surge, stepShip, updateBubbles, updateCloth, updateWater, layoutDroplets } from './animate'
import { BASE_H, build, FEET_H, SHIP_SCALE } from './build'
import { TANK } from './waves'

const noHit = () => null
const TOP = FEET_H + BASE_H // the floor of the glass case

/**
 * "The Cursed Ocean": a wave-toy desk ornament. A galleon rides a swell of blue gel inside a glass case on a walnut base
 * with a brass plaque. Click it and the swell rises for a while. Units are the display's own (the case is 5.5 wide), so
 * the caller scales the whole group down to desk size.
 */
export default function PirateShipDisplay({ env, held, rest, restScale, restYaw }: { env: THREE.Texture; held: RefObject<boolean>; rest: [number, number, number]; restScale: number; restYaw: number }) {
  const d = useMemo(() => build(env), [env])
  useEffect(() => () => d.dispose(), [d])
  const sim = useMemo(() => newSim(), [])
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const root = useRef<THREE.Group>(null)
  const tmp = useMemo(() => newCarry(rest, restYaw), [rest, restYaw])
  const stopOcean = useRef<(() => void) | null>(null)
  useEffect(() => () => stopOcean.current?.(), [])
  const shipRef = useRef<THREE.Group>(null)
  const bubbles = useRef<THREE.InstancedMesh>(null)
  const drops = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') release(held)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held])

  useEffect(() => {
    if (drops.current) layoutDroplets(d, drops.current)
  }, [d])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    // with reduced motion the sea and the ship hold still (time stops at 0); carrying the case to the middle of the view still works
    const t = reduced ? 0 : state.clock.elapsedTime
    stepShip(sim, t, reduced ? 0 : dt)
    updateWater(d, sim, t)
    syncOcean(stopOcean, held.current)
    if (root.current) carry(root.current, tmp, held.current, state.camera, restScale, dt)
    if (shipRef.current) poseShip(shipRef.current, sim)
    updateCloth(d, t)
    if (bubbles.current) updateBubbles(d, bubbles.current, sim, t)
    setCausticTime(d, t)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    toggle(held)
    surge(sim)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  const { baseGeos: g, mat } = d
  const screws: [number, number][] = [[-2.98, -1.62], [2.98, -1.62], [-2.98, 1.62], [2.98, 1.62], [0, -1.63], [0, 1.63], [-2.98, 0], [2.98, 0]]
  const feet: [number, number][] = [[-2.8, -1.5], [2.8, -1.5], [-2.8, 1.5], [2.8, 1.5]]

  return (
    <group name="PirateShipDisplay" ref={root} position={rest} scale={restScale} rotation={[0, restYaw, 0]} onClick={onClick} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      {/* ---- the walnut base ---- */}
      <mesh geometry={g.slab} material={mat.walnut} position={[0, FEET_H + 0.17, 0]} castShadow receiveShadow />
      <mesh geometry={g.plinth} material={mat.walnut} position={[0, FEET_H + 0.34 + 0.055, 0]} castShadow receiveShadow />
      <mesh geometry={g.trim} material={mat.brass} position={[0, FEET_H + 0.34 + 0.002, 0]} scale={[1.0, 1, 1]} />
      <mesh geometry={g.groove} material={mat.felt} position={[0, TOP + 0.0005, 0]} />
      {feet.map(([x, z], i) => (
        <mesh key={i} geometry={g.foot} material={mat.brass} position={[x, 0, z]} />
      ))}
      {screws.map(([x, z], i) => (
        <group key={i} position={[x, FEET_H + 0.34 + 0.007, z]} rotation={[0, i * 0.9, 0]}>
          <mesh geometry={g.screw} material={mat.brass} />
          <mesh geometry={g.slot} material={mat.felt} position={[0, 0.0075, 0]} />
        </group>
      ))}
      {/* the plaque on the front of the base */}
      <group position={[0, FEET_H + 0.17, 1.7 + 0.02]}>
        <mesh geometry={g.plaqueBody} material={mat.brass} />
        <mesh geometry={g.plaqueFace} material={mat.plaque} position={[0, 0, 0.021]} />
        {[-0.8, 0.8].map((x) => (
          <mesh key={x} geometry={g.plaqueScrew} material={mat.brass} position={[x, 0, 0.022]} rotation={[Math.PI / 2, 0, 0]} />
        ))}
      </group>

      {/* ---- everything inside the case is measured from the top of the base ---- */}
      <group position={[0, TOP, 0]}>
        {/* the gel */}
        <mesh geometry={d.gel.floor} material={d.gel.floorMat} position={[0, 0.002, 0]} raycast={noHit} />
        <mesh geometry={d.gel.walls} material={mat.gelWall} renderOrder={1} frustumCulled={false} raycast={noHit} />
        <mesh geometry={d.gel.surface} material={mat.gelSurface} renderOrder={2} frustumCulled={false} />
        {/* light patterns on the floor of the gel */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={mat.caustic} raycast={noHit} renderOrder={1}>
          <planeGeometry args={[TANK.w - 0.3, TANK.d - 0.3]} />
        </mesh>

        {/* the ship */}
        <group ref={shipRef} scale={SHIP_SCALE}>
          {d.shipMeshes.map((m) => (
            <mesh key={m.key} geometry={m.geo} material={m.material} />
          ))}
          {d.sails.map((s, i) => (
            <mesh key={i} geometry={s.geo} material={mat.sail} frustumCulled={false} />
          ))}
          <mesh geometry={d.flagGeo} material={mat.flag} frustumCulled={false} />
          {d.ship.lanterns.map((p, i) => (
            <mesh key={i} geometry={d.lanternGeo} material={mat.lantern} position={p} />
          ))}
          <pointLight position={[0.2, 0.9, 0]} color="#ffb870" intensity={0.5} distance={2.2} decay={2} />
        </group>

        {/* bubbles and drops */}
        <instancedMesh ref={bubbles} args={[d.bubbleGeo, mat.bubble, d.bubbles.length]} frustumCulled={false} renderOrder={2} raycast={noHit} />
        <instancedMesh ref={drops} args={[d.dropletGeo, mat.droplet, d.droplets.length]} frustumCulled={false} renderOrder={3} raycast={noHit} />

        {/* the glass case */}
        {d.panels.map((p, i) => (
          <group key={i} position={p.pos}>
            <mesh geometry={p.geo} material={mat.glass} renderOrder={3} />
            <lineSegments geometry={p.edges} material={mat.glassEdge} renderOrder={4} raycast={noHit} />
          </group>
        ))}
        <lineSegments geometry={d.scratches} material={mat.scratch} renderOrder={4} raycast={noHit} />

        {/* studio light for the display: cool blue from the right, amber from behind */}
        <pointLight position={[3.2, 2.4, 1.2]} color="#7fc4ff" intensity={0.9} distance={7} decay={2} />
        <pointLight position={[-1.5, 3.2, -2]} color="#ffb870" intensity={0.7} distance={7} decay={2} />
      </group>
    </group>
  )
}
