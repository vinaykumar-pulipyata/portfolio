import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { contactShadowTexture } from './textures'

export interface Blob {
  x: number
  y: number
  z: number
  /** Size along x and z. */
  w: number
  d: number
  opacity: number
  /** Turn about the vertical axis (radians). */
  yaw?: number
}

/**
 * Soft contact shadows under things that stand on a surface. They stand in for ambient occlusion,
 * the darkening where an object meets what it rests on, which real-time shadow maps do not give.
 */
export default function ContactBlobs({ blobs }: { blobs: Blob[] }) {
  const stuff = useMemo(() => ({ tex: contactShadowTexture(), geo: new THREE.PlaneGeometry(1, 1) }), [])
  useEffect(() => () => {
    stuff.tex.dispose()
    stuff.geo.dispose()
  }, [stuff])
  return (
    <group name="ContactBlobs">
      {blobs.map((b, i) => (
        <mesh key={i} geometry={stuff.geo} position={[b.x, b.y, b.z]} rotation={[-Math.PI / 2, 0, b.yaw ?? 0]} scale={[b.w, b.d, 1]} renderOrder={1}>
          <meshBasicMaterial map={stuff.tex} color="#000000" transparent opacity={b.opacity} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
