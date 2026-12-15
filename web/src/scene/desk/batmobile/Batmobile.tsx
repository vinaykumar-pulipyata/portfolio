import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { carry, dragBy, newSim, release, runSequence, startDrag, toggle } from './animate'
import { buildTumbler } from './build'
import { stopSound } from './sound'
import { REST, REST_YAW, SCALE } from './config'

const REST_ROT: [number, number, number] = [0, REST_YAW, 0]

/**
 * The Dark Knight Tumbler, a die-cast collectible on the desk in front of the Black Pearl. Click it and it is lifted to the
 * middle of the view (drag to turn it) while it wakes up: headlights, the roof hatch opening on its hinges, the fins lifting,
 * the turbine spinning up and blue-lit, then a puff of exhaust mist. Click again, or press Esc, and it goes back and shuts down.
 */
export default function Batmobile({ env, held, rival }: { env: THREE.Texture; held: RefObject<boolean>; rival: RefObject<boolean> }) {
  const t = useMemo(() => buildTumbler(env), [env])
  useEffect(() => () => t.dispose(), [t])
  const root = useRef<THREE.Group>(null)
  const sim = useMemo(() => newSim(), [])
  useEffect(() => () => stopSound(sim.sfx), [sim])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') release(held)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held])

  useFrame((state, delta) => {
    const g = root.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    if (held.current && rival.current) release(held) // the ship was picked up: put the car down
    carry(g, sim, held.current, state.camera, dt)
    const cam = state.camera as THREE.PerspectiveCamera
    const px = ((state.size.height * state.gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2))) * g.scale.x
    runSequence(t, sim, held.current, dt, state.clock.elapsedTime, px)
  })

  // while the car is held, dragging on it turns it; a press that barely moves is a click and puts it down
  const down = useRef<{ x: number; y: number } | null>(null)
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    startDrag(sim)
    if (!held.current) return
    down.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }
  }
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = down.current
      if (!d) return
      dragBy(sim, e.clientX - d.x, e.clientY - d.y)
      d.x = e.clientX
      d.y = e.clientY
    }
    const up = () => {
      down.current = null
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [sim])
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (sim.drag > 5) return // that was a drag, not a click
    if (!held.current) release(rival) // the ship goes back if it was in your hands
    toggle(held)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group name="Batmobile" ref={root} position={REST} scale={SCALE} rotation={REST_ROT} onClick={onClick} onPointerDown={onDown} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
      <primitive object={t.root} />
    </group>
  )
}
