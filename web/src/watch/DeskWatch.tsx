import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { buildWatch } from './build'
import { updateClock } from './clock'
import { MM, REST_POS } from './deskPlacement'
import type { ComponentRegistry } from './registry'
import { dragBy, newWatchSim, startDrag, stepWatch } from './deskCarry'
import WatchStand from './WatchStand'
import { watchUi } from './watchUi'
import { stopWatchSound, syncWatchSound } from './watchSound'

/** Show or hide the movement's parts (a plain function: it changes the scene's objects). Only does anything when the answer changes. */
function showMovement(registry: ComponentRegistry, on: boolean, shown: { current: boolean }) {
  if (on === shown.current) return
  shown.current = on
  for (const c of registry.inGroup('movement')) c.object.visible = on
}

const release = (r: RefObject<boolean>) => {
  r.current = false
}
const pickUp = (r: RefObject<boolean>, rivals: RefObject<boolean>[]) => {
  rivals.forEach(release)
  r.current = true
}

/**
 * The Seiko, standing on a watch stand behind the earbuds, showing the real time (its seconds hand beats six times a second).
 * Click it and it is brought to the middle of the view, whole, with two buttons in the top right: the 3D view (drag to turn it) and the
 * exploded view (it comes apart, part by part). Click it again, press Esc, or click empty space and it goes back to its stand.
 */
export default function DeskWatch({ env, held, rivals }: { env: THREE.Texture; held: RefObject<boolean>; rivals: RefObject<boolean>[] }) {
  const watch = useMemo(() => buildWatch(env), [env])
  useEffect(() => () => watch.dispose(), [watch])
  useEffect(() => stopWatchSound, [])
  const root = useRef<THREE.Group>(null)
  const stand = useRef<THREE.Group>(null)
  const sim = useMemo(() => newWatchSim(), [])
  const down = useRef<{ x: number; y: number } | null>(null)
  const shown = useRef(true) // whether the movement is currently drawn

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') release(held)
    }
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
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [held, sim])

  useFrame((state, delta) => {
    if (!root.current || !stand.current) return
    if (held.current && rivals.some((r) => r.current)) release(held) // something else was picked up: the watch goes back
    watchUi.sync(held.current)
    stepWatch(sim, root.current, stand.current, watch.registry, held.current, watchUi.get().view === 'exploded', state.camera, Math.min(delta, 0.05))
    syncWatchSound(held.current, sim.h, sim.p)
    updateClock(watch, new Date())
    // the movement is inside the case: while the watch rests on its stand nothing of it can be seen, so it is not drawn
    showMovement(watch.registry, held.current || sim.h > 0.001, shown)
  })

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    startDrag(sim)
    if (held.current) down.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (sim.drag > 5) return // that was a drag, not a click
    if (held.current) release(held)
    else pickUp(held, rivals)
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <>
      <WatchStand />
      <group ref={root} name="DeskWatch" position={REST_POS} quaternion={sim.restQuat} scale={MM} onClick={onClick} onPointerDown={onDown} onPointerOver={cursor('pointer')} onPointerOut={cursor('')}>
        {/* built with the dial up; stood on its end so the dial faces you and 12 o'clock is up */}
        <group ref={stand} rotation={[Math.PI / 2, 0, 0]}>
          <primitive object={watch.root} />
        </group>
      </group>
    </>
  )
}
