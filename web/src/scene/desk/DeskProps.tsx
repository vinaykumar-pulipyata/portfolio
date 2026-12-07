import { useEffect, type RefObject } from 'react'
import * as THREE from 'three'
import { markDone } from '../../boot/loading'
import { SETUP_Z } from '../room/wallConst'
import ContactBlobs from './ContactBlobs'
import { SNAKE_AT, SUCC_AT, SUCC_SCALE } from './layout'
import Phone from './Phone'
import Plant from './Plant'
import SnakePlant from './SnakePlant'

/** Everything that decorates the desk, apart from the laptop and the clock. Positions are chosen to clear both. */
export default function DeskProps({ env, wet, phone, others }: { env: THREE.Texture; wet: RefObject<number>; phone: RefObject<boolean>; others: RefObject<boolean>[] }) {
  useEffect(() => markDone('desk'), []) // every prop has built its geometry and materials
  return (
    <group name="DeskProps" position={[0, 0, SETUP_Z]}>
      <ContactBlobs
        blobs={[
          { x: SNAKE_AT[0], y: 0.004, z: SNAKE_AT[2], w: 1.9, d: 1.9, opacity: 0.6 }, // snake plant
          { x: SUCC_AT[0], y: 0.004, z: SUCC_AT[2], w: 1.1, d: 1.1, opacity: 0.55 }, // succulent
          { x: -4.4, y: 0.004, z: -1.0, w: 1.5, d: 1.5, opacity: 0.5 }, // clock stand
          { x: -4.4, y: 0.004, z: 0.65, w: 1.15, d: 1.3, opacity: 0.5 }, // phone stand
          { x: -3.35, y: 0.004, z: 0.85, w: 1.1, d: 1.0, opacity: 0.5 }, // earbuds case
        ]}
      />
      {/* in front of the clock: an Android phone (the earbuds case beside it is in the scene itself, as it can be picked up) */}
      <Phone env={env} position={[-4.4, 0, 0.75]} yaw={0} held={phone} others={others} />
      <SnakePlant env={env} position={SNAKE_AT} wet={wet} />
      <Plant env={env} position={SUCC_AT} scale={SUCC_SCALE} wet={wet} />
    </group>
  )
}
