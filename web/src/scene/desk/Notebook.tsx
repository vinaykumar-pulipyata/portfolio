import { useMemo } from 'react'
import * as THREE from 'three'
import { useDispose } from '../shared/useDispose'
import Book from './Book'

/** A notebook with an elastic band and a pen lying across it. */
export default function Notebook({ env, position, rotationY }: { env: THREE.Texture; position: [number, number, number]; rotationY: number }) {
  const parts = useMemo(() => {
    const band = new THREE.BoxGeometry(0.03, 0.012, 1.5)
    const body = new THREE.CylinderGeometry(0.052, 0.052, 1.35, 24)
    body.rotateZ(Math.PI / 2)
    const tip = new THREE.ConeGeometry(0.052, 0.16, 24)
    tip.rotateZ(Math.PI / 2)
    const clip = new THREE.BoxGeometry(0.34, 0.012, 0.026)
    const bandMat = new THREE.MeshStandardMaterial({ color: '#1f1a16', roughness: 0.6 })
    const penMat = new THREE.MeshStandardMaterial({ color: '#1f1d18', roughness: 0.38, metalness: 0.3, envMap: env, envMapIntensity: 0.8 })
    const metal = new THREE.MeshStandardMaterial({ color: '#c6c8cb', roughness: 0.3, metalness: 1, envMap: env, envMapIntensity: 1 })
    return { band, body, tip, clip, bandMat, penMat, metal }
  }, [env])
  useDispose(Object.values(parts))

  const w = 1.05
  const d = 1.48
  const h = 0.14
  return (
    <group name="Notebook" position={position} rotation={[0, rotationY, 0]}>
      <Book w={w} d={d} h={h} cover="#5a4333" env={env} />
      <mesh geometry={parts.band} material={parts.bandMat} position={[0.28, h + 0.004, 0]} />
      {/* the pen rests across the cover */}
      <group name="Pen" position={[-0.05, h + 0.055, 0.12]} rotation={[0, 0.5, 0]}>
        <mesh geometry={parts.body} material={parts.penMat} castShadow />
        <mesh geometry={parts.tip} material={parts.metal} position={[0.75, 0, 0]} castShadow />
        <mesh geometry={parts.clip} material={parts.metal} position={[-0.42, 0.058, 0]} />
      </group>
    </group>
  )
}
