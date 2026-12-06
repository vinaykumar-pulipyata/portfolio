import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CurtainState } from '../room/curtainState'
import { lightingAt, skyAt } from '../room/sky'

interface Rig {
  hemi: THREE.HemisphereLight
  key: THREE.DirectionalLight
  sun: THREE.DirectionalLight
}

/** Closed curtains let only a little of the sunlight through. */
const throughCurtains = (open: number) => 0.3 + 0.7 * open

const SUN_DISTANCE = 45

/** Tint the lights to the time of day (a plain function, so the component never mutates what it holds). */
function tint({ hemi, key, sun }: Rig) {
  const l = lightingAt(skyAt(new Date()))
  hemi.intensity = l.hemiI
  key.intensity = l.keyI
  key.color.setRGB(l.key[0] / 255, l.key[1] / 255, l.key[2] / 255, THREE.SRGBColorSpace)
  sun.position.set(l.sunDir[0] * SUN_DISTANCE, l.sunDir[1] * SUN_DISTANCE, l.sunDir[2] * SUN_DISTANCE)
  sun.color.setRGB(l.sun[0] / 255, l.sun[1] / 255, l.sun[2] / 255, THREE.SRGBColorSpace)
  sun.userData.base = l.sunI
}

/**
 * Lights: the sun (or the moon) shining in through the window, which casts the window's shadows on
 * the floor and the chair's shadow; a soft key and a low fill around the desk; the room's lamps; and
 * the screen's own glow on the keys. Colour and strength follow the time of day.
 */
export default function Lights({ glow, curtains }: { glow: RefObject<THREE.PointLight | null>; curtains: RefObject<CurtainState> }) {
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const last = useRef(-1)

  useFrame(() => {
    if (sun.current) sun.current.intensity = ((sun.current.userData.base as number | undefined) ?? 3) * throughCurtains(curtains.current.value)
    const slot = Math.floor(Date.now() / 20000) // the light changes slowly: retint every 20 s
    if (slot === last.current || !hemi.current || !key.current || !sun.current) return
    last.current = slot
    tint({ hemi: hemi.current, key: key.current, sun: sun.current })
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#dfe6ee', '#3a2e22', 0.3]} />
      {/* a soft key around the desk, from the front and the left */}
      <directionalLight
        ref={key}
        position={[-3.2, 5.2, 3.8]}
        intensity={1.3}
        color="#fff1e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.4}
        shadow-camera-bottom={-3.4}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
      />
      {/* the sun or the moon: the walls cast shadows, so the light only gets in through the window */}
      <directionalLight
        ref={sun}
        position={[SUN_DISTANCE, 20, 0]}
        intensity={3}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {/* a soft fill for the right side of the desk, the plants and the floor below it */}
      <pointLight position={[2.4, 3.4, 4.6]} intensity={10} distance={13} decay={2} color="#ffe8cc" />
      <pointLight position={[-1, -2.5, 3]} intensity={9} distance={16} decay={2} color="#ffe6c8" />
      <pointLight ref={glow} color="#b9e6c4" intensity={0} distance={4} decay={2} />
    </>
  )
}
