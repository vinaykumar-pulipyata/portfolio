import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BASE } from '../laptop/dims'
import { WALL_X, WALL_Z } from '../room/wallConst'
import { contactShadowTexture, woodTexture } from './textures'

// A walnut corner desk: its back edge touches the back wall and its right edge the right wall.
const X0 = -3.7
const X1 = WALL_X
const Z1 = 3.25
const TOP = { w: X1 - X0, d: Z1 - WALL_Z, t: 0.4 }
const LEG = { s: 0.35, h: 7.1 }

const LEGS: [number, number][] = [
  [X0 + 0.3, WALL_Z + 0.3],
  [X1 - 0.3, WALL_Z + 0.3],
  [X0 + 0.3, Z1 - 0.3],
  [X1 - 0.3, Z1 - 0.3],
]

/** The desk: a walnut top with legs, plus a soft blob that grounds the laptop's feet. */
export default function Desk({ env }: { env: THREE.Texture }) {
  const stuff = useMemo(() => {
    const wood = woodTexture()
    wood.repeat.set(1.6, 1.1)
    return {
      wood,
      blob: contactShadowTexture(),
      top: new RoundedBoxGeometry(TOP.w, TOP.t, TOP.d, 3, 0.06),
      leg: new THREE.BoxGeometry(LEG.s, LEG.h, LEG.s),
      topMat: new THREE.MeshPhysicalMaterial({ map: wood, bumpMap: wood, bumpScale: 0.8, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.45, envMap: env, envMapIntensity: 0.35 }),
      legMat: new THREE.MeshStandardMaterial({ color: '#2c2118', roughness: 0.6, metalness: 0 }),
    }
  }, [env])
  useEffect(() => () => {
    stuff.wood.dispose()
    stuff.blob.dispose()
    ;[stuff.top, stuff.leg, stuff.topMat, stuff.legMat].forEach((x) => x.dispose())
  }, [stuff])

  return (
    <>
      <mesh name="Desk" geometry={stuff.top} material={stuff.topMat} position={[(X0 + X1) / 2, -TOP.t / 2, (WALL_Z + Z1) / 2]} receiveShadow />
      {LEGS.map(([x, z]) => (
        <mesh key={`${x}${z}`} name="DeskLeg" geometry={stuff.leg} material={stuff.legMat} position={[x, -TOP.t - LEG.h / 2, z]} />
      ))}
      <mesh name="ContactShadow" rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} renderOrder={1}>
        <planeGeometry args={[BASE.w + 0.9, BASE.d + 0.7]} />
        <meshBasicMaterial map={stuff.blob} color="#000000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </>
  )
}
