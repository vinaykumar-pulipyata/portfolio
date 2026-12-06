import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lathe } from '../shared/lathe'
import { useDispose } from '../shared/useDispose'

/** A small succulent in a terracotta pot: leaves arranged on the golden angle, upright toward the middle. */
/** After a spray the leaves are wet: shinier and smoother, fading as they dry (a plain function: it mutates the shared material). */
function glisten(mat: THREE.MeshStandardMaterial, wet: number) {
  mat.roughness = 0.55 - 0.4 * wet
  mat.envMapIntensity = 0.5 + 1.0 * wet
}

export default function Plant({ env, position, scale = 1, wet }: { env: THREE.Texture; position: [number, number, number]; scale?: number; wet: RefObject<number> }) {
  const leaves = useRef<THREE.InstancedMesh>(null)
  const parts = useMemo(() => {
    const pot = lathe([
      [0, 0],
      [0.27, 0],
      [0.3, 0.02],
      [0.43, 0.54],
      [0.47, 0.57],
      [0.47, 0.66],
      [0.43, 0.66],
      [0.41, 0.6],
      [0, 0.6],
    ])
    const soil = new THREE.CircleGeometry(0.4, 40)
    const leaf = new THREE.SphereGeometry(1, 12, 9)
    const clay = new THREE.MeshStandardMaterial({ color: '#b0654a', roughness: 0.82, envMap: env, envMapIntensity: 0.3 })
    const dirt = new THREE.MeshStandardMaterial({ color: '#2e2118', roughness: 1 })
    const green = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, envMap: env, envMapIntensity: 0.5 })
    return { pot, soil, leaf, clay, dirt, green }
  }, [env])
  useDispose(Object.values(parts))
  useFrame(() => glisten(parts.green, wet.current))

  const COUNT = 26
  useLayoutEffect(() => {
    const mesh = leaves.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const dir = new THREE.Vector3()
    const pos = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const color = new THREE.Color()
    const base = new THREE.Vector3(0, 0.6, 0)
    for (let i = 0; i < COUNT; i++) {
      const f = i / (COUNT - 1) // 0: outer leaves, 1: the new ones in the middle
      const around = i * 2.399963 // golden angle, so no two leaves line up
      const tilt = THREE.MathUtils.lerp(1.25, 0.18, f) // from nearly flat to nearly upright
      dir.set(Math.sin(tilt) * Math.cos(around), Math.cos(tilt), Math.sin(tilt) * Math.sin(around))
      const len = THREE.MathUtils.lerp(0.34, 0.16, f)
      pos.copy(base).addScaledVector(dir, len * 0.9)
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
      scale.set(0.085 * (1 - f * 0.3), len, 0.03)
      mesh.setMatrixAt(i, m.compose(pos, q, scale))
      // moss green, with the outer leaves a little darker and the middle a little lighter
      mesh.setColorAt(i, color.set('#5f7d4f').lerp(new THREE.Color('#9cb87a'), f))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  return (
    <group name="Plant" position={position} scale={scale}>
      <mesh name="Pot" geometry={parts.pot} material={parts.clay} castShadow receiveShadow />
      <mesh name="Soil" geometry={parts.soil} material={parts.dirt} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.575, 0]} />
      <instancedMesh ref={leaves} name="Succulent" args={[parts.leaf, parts.green, COUNT]} frustumCulled={false} castShadow />
    </group>
  )
}
