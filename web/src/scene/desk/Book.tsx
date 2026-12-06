import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { useDispose } from '../shared/useDispose'

/** A hardback: a cloth cover with a slightly smaller block of pages inside it. Centred on x and z, resting on y = 0. */
export default function Book({ w, d, h, cover, env }: { w: number; d: number; h: number; cover: string; env: THREE.Texture }) {
  const parts = useMemo(() => {
    const board = Math.min(0.02, h * 0.18) // cover board thickness
    return {
      shell: new RoundedBoxGeometry(w, h, d, 3, 0.015),
      pages: new THREE.BoxGeometry(w - 0.06, h - 2 * board, d - 0.04),
      coverMat: new THREE.MeshStandardMaterial({ color: cover, roughness: 0.75, metalness: 0, envMap: env, envMapIntensity: 0.4 }),
      pageMat: new THREE.MeshStandardMaterial({ color: '#e6dfcf', roughness: 0.9, metalness: 0 }),
    }
  }, [w, d, h, cover, env])
  useDispose(Object.values(parts))

  return (
    <group name="Book">
      <mesh geometry={parts.shell} material={parts.coverMat} position={[0, h / 2, 0]} castShadow receiveShadow />
      {/* the page block shows at the open edge (the side away from the spine) */}
      <mesh geometry={parts.pages} material={parts.pageMat} position={[0.035, h / 2, 0.005]} />
    </group>
  )
}
