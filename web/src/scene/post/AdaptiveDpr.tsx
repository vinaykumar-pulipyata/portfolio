import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

// Draws the room at a lower pixel density when the screen's own density is more than the graphics chip can keep up with. On a Retina
// screen the room is drawn with four times the pixels of a plain one, and on an integrated chip that measured 16 to 18 frames a second
// (against 46 to 61 at one pixel per CSS pixel). This watches the frame time and steps the density down (2, 1.5, 1.25, 1) when the
// frame rate stays under about 30 a second. It only ever steps down, so the picture never flips back and forth, and a machine that
// keeps up is left at full density.
const STEPS = [2, 1.5, 1.25, 1]
const SLOW = 1 / 30 // seconds a frame may take, on average, before the density comes down
const WARM_UP = 45 // frames to ignore at the start: shaders and textures are still settling
const PATIENCE = 30 // frames in a row over the limit before stepping down
const COOL_DOWN = 90 // frames to wait after a step, so the next measure is of the new density

interface State {
  ema: number
  frames: number
  slow: number
  cool: number
}

/** One frame of the monitor (a plain function: it runs every frame and keeps its numbers in `s`). */
function watch(s: State, dt: number, dpr: number, onLower: (dpr: number) => void) {
  if (dt > 0.25) return // a stall (a hidden tab, a shader compiling): it says nothing about the chip
  s.frames++
  s.ema += (dt - s.ema) * 0.1
  if (s.cool > 0) {
    s.cool--
    return
  }
  if (s.frames < WARM_UP) return
  s.slow = s.ema > SLOW ? s.slow + 1 : 0
  if (s.slow < PATIENCE) return
  const next = STEPS.find((v) => v < dpr - 0.01)
  if (next !== undefined) onLower(next)
  s.slow = 0
  s.cool = COOL_DOWN
  s.ema = 1 / 60
}

/** `dpr` is the density now in use; `onLower` is told the next lower one (the scene owns the number and gives it to the Canvas). */
export default function AdaptiveDpr({ dpr, onLower }: { dpr: number; onLower: (dpr: number) => void }) {
  const state = useRef<State>({ ema: 1 / 60, frames: 0, slow: 0, cool: 0 })
  useFrame((_, dt) => watch(state.current, dt, dpr, onLower))
  return null
}
