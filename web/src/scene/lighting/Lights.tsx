import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CurtainState } from '../room/curtainState'
import { lightingAt, skyAt } from '../room/sky'

interface Rig {
  hemi: THREE.HemisphereLight
  key: THREE.DirectionalLight
  rim: THREE.SpotLight
}

/** Closed curtains let only a little of the window light through. */
const throughCurtains = (open: number) => 0.3 + 0.7 * open

/** Tint the lights to the time of day (a plain function, so the component never mutates what it holds). */
function tint({ hemi, key, rim }: Rig) {
  const l = lightingAt(skyAt(new Date()))
  hemi.intensity = l.hemiI
  key.intensity = l.keyI
  key.color.setRGB(l.key[0] / 255, l.key[1] / 255, l.key[2] / 255, THREE.SRGBColorSpace)
  rim.userData.base = l.rimI
  rim.color.setRGB(l.rim[0] / 255, l.rim[1] / 255, l.rim[2] / 255, THREE.SRGBColorSpace)
}

/**
 * Lights: a large soft key, a low fill, the window light coming in from behind the desk (sun or
 * moon coloured), and the screen's own glow on the keys. Colour and strength follow the time of day.
 */
export default function Lights({ glow, curtains }: { glow: RefObject<THREE.PointLight | null>; curtains: RefObject<CurtainState> }) {
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.SpotLight>(null)
  const last = useRef(-1)

  useFrame(() => {
    if (rim.current) rim.current.intensity = ((rim.current.userData.base as number | undefined) ?? 45) * throughCurtains(curtains.current.value)
    const slot = Math.floor(Date.now() / 20000) // the light changes slowly: retint every 20 s
    if (slot === last.current || !hemi.current || !key.current || !rim.current) return
    last.current = slot
    tint({ hemi: hemi.current, key: key.current, rim: rim.current })
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#dfe6ee', '#2a1e14', 0.28]} />
      <directionalLight
        ref={key}
        position={[-3.2, 5.2, 3.8]}
        intensity={2.1}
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
      {/* the window: light comes in from behind the desk */}
      <spotLight ref={rim} position={[0, 2.6, -2.6]} intensity={45} angle={0.95} penumbra={1} decay={2} color="#ffe9c4" />
      {/* a soft fill for the right side of the room: the right wall, the plants and the end of the desk */}
      <pointLight position={[2.4, 3.4, 1.6]} intensity={10} distance={13} decay={2} color="#ffe8cc" />
      <pointLight ref={glow} color="#b9e6c4" intensity={0} distance={4} decay={2} />
    </>
  )
}
