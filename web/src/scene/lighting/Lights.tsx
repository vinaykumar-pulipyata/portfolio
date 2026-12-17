import { useEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { CurtainState } from '../room/curtainState'
import type { LedState } from '../room/ledState'
import { lightingAt, skyAt } from '../room/sky'

interface Rig {
  hemi: THREE.HemisphereLight
  key: THREE.DirectionalLight
  sun: THREE.DirectionalLight
}

/** Closed curtains keep out the daylight: only a faint glow gets round them. */
const throughCurtains = (open: number) => 0.04 + 0.96 * open
/** And the room goes dark with them: the lights that stand in for daylight bouncing about the room fade to a little. */
const roomLight = (open: number) => 0.1 + 0.9 * open
/** The reflections in the shiny things come from a studio picture, which would still light everything: dim the picture too. */
const EXPOSURE = 1.05
const exposure = (open: number) => EXPOSURE * (0.4 + 0.6 * open)
/** Set the renderer's exposure (a plain function: it runs every frame and changes the renderer). */
const setExposure = (gl: THREE.WebGLRenderer, v: number) => {
  gl.toneMappingExposure = v
}
/** The wall lamp (the question block) lights the whole room when it is on: one broad light up under the ceiling. */
const LAMP_ROOM = 380
const FILL_A = 10
const FILL_B = 9

const SUN_DISTANCE = 45
/** How often the sun's shadow map is redrawn (seconds). */
const SUN_SHADOW_EVERY = 0.25

/** Tint the lights to the time of day (a plain function, so the component never mutates what it holds). */
function tint({ hemi, key, sun }: Rig) {
  const l = lightingAt(skyAt(new Date()))
  key.color.setRGB(l.key[0] / 255, l.key[1] / 255, l.key[2] / 255, THREE.SRGBColorSpace)
  sun.position.set(l.sunDir[0] * SUN_DISTANCE, l.sunDir[1] * SUN_DISTANCE, l.sunDir[2] * SUN_DISTANCE)
  sun.color.setRGB(l.sun[0] / 255, l.sun[1] / 255, l.sun[2] / 255, THREE.SRGBColorSpace)
  sun.userData.base = l.sunI
  hemi.userData.base = l.hemiI
  key.userData.base = l.keyI
}

/**
 * Lights: the sun (or the moon) shining in through the window, which casts the window's shadows on
 * the floor and the chair's shadow; a soft key and a low fill around the desk; the room's lamps; and
 * the screen's own glow on the keys. Colour and strength follow the time of day.
 */
export default function Lights({ glow, curtains, led }: { glow: RefObject<THREE.PointLight | null>; curtains: RefObject<CurtainState>; led: RefObject<LedState> }) {
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const fillA = useRef<THREE.PointLight>(null)
  const fillB = useRef<THREE.PointLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const last = useRef(-1)
  const gl = useThree((s) => s.gl)
  const sunAge = useRef(0) // seconds since the sun's shadow map was last drawn
  const lastOpen = useRef(-1)
  const frame = useRef(0)
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches).current

  // The sun's shadow map covers the whole room and only matters on the floor and the chair, so it is redrawn a few times a second, not every
  // frame (it is the larger of the two shadow passes). It is also redrawn the moment the curtains move, since they are what shades the room.
  useEffect(() => {
    for (const light of [sun.current, key.current]) {
      if (!light) continue
      light.shadow.autoUpdate = false
      light.shadow.needsUpdate = true
    }
  }, [])

  useFrame((state, dt) => {
    sunAge.current += dt
    if (sun.current && (sunAge.current > SUN_SHADOW_EVERY || Math.abs(curtains.current.value - lastOpen.current) > 0.002)) {
      sun.current.shadow.needsUpdate = true
      sunAge.current = 0
    }
    lastOpen.current = curtains.current.value
    // the desk light's shadow map is redrawn every other frame (30 times a second at 60 fps): nothing on a desk moves fast enough to show it
    frame.current++
    if (key.current && frame.current % 2 === 0) key.current.shadow.needsUpdate = true
    const open = curtains.current.value
    const lampOn = led.current.value // 0 to 1: how lit the wall lamp is
    const lit = Math.max(open, lampOn) // a room is bright if the daylight is let in or the lamp is on
    if (lamp.current) lamp.current.intensity = LAMP_ROOM * lampOn
    if (sun.current) sun.current.intensity = ((sun.current.userData.base as number | undefined) ?? 3) * throughCurtains(open)
    if (hemi.current) hemi.current.intensity = ((hemi.current.userData.base as number | undefined) ?? 0.3) * roomLight(lit)
    const drift = reduced ? 1 : 1 + 0.014 * Math.sin(state.clock.elapsedTime * 0.17) + 0.009 * Math.sin(state.clock.elapsedTime * 0.43 + 1) // the light breathes a little (about 2%), as a room's does
    if (key.current) key.current.intensity = ((key.current.userData.base as number | undefined) ?? 1.3) * roomLight(lit) * drift
    if (fillA.current) fillA.current.intensity = FILL_A * roomLight(lit) * drift
    if (fillB.current) fillB.current.intensity = FILL_B * roomLight(lit) * drift
    setExposure(gl, exposure(lit))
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
        shadow-radius={3}
        shadow-blurSamples={8}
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
      <pointLight ref={fillA} position={[2.4, 3.4, 4.6]} intensity={FILL_A} distance={13} decay={2} color="#ffe8cc" />
      <pointLight ref={fillB} position={[-1, -2.5, 3]} intensity={FILL_B} distance={16} decay={2} color="#ffe6c8" />
      {/* the wall lamp's light for the whole room: warm, from high up in the middle of it (the lit block itself is in room/QuestionBlockLight) */}
      <pointLight ref={lamp} position={[-10, 15, 10]} intensity={0} distance={80} decay={2} color="#fff0d8" />
      <pointLight ref={glow} color="#b9e6c4" intensity={0} distance={4} decay={2} />
    </>
  )
}
