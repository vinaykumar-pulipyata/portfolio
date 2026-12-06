import { useEffect, type RefObject } from 'react'
import * as THREE from 'three'
import { markDone } from '../../boot/loading'
import { SETUP_Z } from '../room/wallConst'
import ContactBlobs from './ContactBlobs'
import Phone from './Phone'
import Plant from './Plant'
import SnakePlant from './SnakePlant'

/** Everything that decorates the desk, apart from the laptop and the clock. Positions are chosen to clear both. */
export default function DeskProps({ env, wet }: { env: THREE.Texture; wet: RefObject<number> }) {
  useEffect(() => markDone('desk'), []) // every prop has built its geometry and materials
  return (
    <group name="DeskProps" position={[0, 0, SETUP_Z]}>
      <ContactBlobs
        blobs={[
          { x: 3.7, y: 0.004, z: -1.1, w: 1.9, d: 1.9, opacity: 0.6 }, // snake plant
          { x: 3.2, y: 0.004, z: 0.1, w: 1.1, d: 1.1, opacity: 0.55 }, // succulent
          { x: -4.4, y: 0.004, z: -1.0, w: 1.5, d: 1.5, opacity: 0.5 }, // clock stand
          { x: -4.4, y: 0.004, z: 0.65, w: 1.15, d: 1.3, opacity: 0.5 }, // phone stand
          { x: -3.35, y: 0.004, z: 0.85, w: 1.1, d: 1.0, opacity: 0.5 }, // earbuds case
        ]}
      />
      {/* in front of the clock: an Android phone (the earbuds case beside it is in the scene itself, as it can be picked up) */}
      <Phone env={env} position={[-4.4, 0, 0.75]} yaw={0} />
      <SnakePlant env={env} position={[3.7, 0, -1.1]} wet={wet} />
      <Plant env={env} position={[3.2, 0, 0.1]} scale={0.62} wet={wet} />
    </group>
  )
}
