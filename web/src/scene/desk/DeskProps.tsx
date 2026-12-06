import { useEffect } from 'react'
import * as THREE from 'three'
import { markDone } from '../../boot/loading'
import Notebook from './Notebook'
import Plant from './Plant'
import SnakePlant from './SnakePlant'

/** Everything that decorates the desk, apart from the laptop and the clock. Positions are chosen to clear both. */
export default function DeskProps({ env }: { env: THREE.Texture }) {
  useEffect(() => markDone('desk'), []) // every prop has built its geometry and materials
  return (
    <group name="DeskProps">
      <SnakePlant env={env} position={[3.05, 0, -2.0]} />
      <Plant env={env} position={[2.5, 0, -1.2]} scale={0.62} />
      <Notebook env={env} position={[1.1, 0, 2.3]} rotationY={0.28} />
    </group>
  )
}
