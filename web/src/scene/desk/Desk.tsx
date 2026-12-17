import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BASE } from '../laptop/dims'
import { LAPTOP_X, SETUP_Z, WALL_Z } from '../room/wallConst'
import { contactShadowTexture, woodRoughness, woodTexture } from './textures'

// A floating walnut desk, fixed straight to the left wall: no legs. 112 cm wide, 62 cm deep, 3 cm thick.
const X0 = -6.2
const X1 = 5.0
const Z1 = 3.25
const TOP = { w: X1 - X0, d: Z1 - WALL_Z, t: 0.3 }

/** The desk: a thick walnut slab with softened edges, plus a soft blob that grounds the laptop's feet. */
export default function Desk({ env }: { env: THREE.Texture }) {
  const stuff = useMemo(() => {
    const wood = woodTexture()
    wood.repeat.set(2.0, 1.1)
    const rough = woodRoughness()
    rough.repeat.set(2.0, 1.1)
    return {
      wood,
      rough,
      blob: contactShadowTexture(),
      top: new RoundedBoxGeometry(TOP.w, TOP.t, TOP.d, 4, 0.06),
      // two flat steel cleats fixing the slab to the wall: they sit behind it and are hidden from the front
      cleat: new THREE.BoxGeometry(2.4, 0.5, 0.14),
      topMat: new THREE.MeshPhysicalMaterial({ map: wood, bumpMap: wood, bumpScale: 0.8, roughnessMap: rough, roughness: 0.9, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.45, envMap: env, envMapIntensity: 0.35 }),
      cleatMat: new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.5, metalness: 0.8 }),
    }
  }, [env])
  useEffect(() => () => {
    stuff.wood.dispose()
    stuff.rough.dispose()
    stuff.blob.dispose()
    ;[stuff.top, stuff.cleat, stuff.topMat, stuff.cleatMat].forEach((x) => x.dispose())
  }, [stuff])

  return (
    <>
      <mesh name="Desk" geometry={stuff.top} material={stuff.topMat} position={[(X0 + X1) / 2, -TOP.t / 2, (WALL_Z + Z1) / 2]} castShadow receiveShadow />
      {[-3.2, 2.6].map((x) => (
        <mesh key={x} geometry={stuff.cleat} material={stuff.cleatMat} position={[x, -TOP.t - 0.25, WALL_Z + 0.07]} />
      ))}
      <mesh name="ContactShadow" rotation={[-Math.PI / 2, 0, 0]} position={[LAPTOP_X, 0.003, SETUP_Z]} renderOrder={1}>
        <planeGeometry args={[BASE.w + 0.9, BASE.d + 0.7]} />
        <meshBasicMaterial map={stuff.blob} color="#000000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </>
  )
}
