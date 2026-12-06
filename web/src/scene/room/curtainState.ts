import type { RefObject } from 'react'

/** Curtain state shared with the lights: `value` is how open they are now, `target` where they are heading (1 open, 0 closed). */
export interface CurtainState {
  value: number
  target: number
}

/** Open if closed, close if open (a plain function, so components never mutate what they are handed). */
export const toggleCurtains = (s: RefObject<CurtainState>) => {
  s.current.target = s.current.target > 0.5 ? 0 : 1
}

/** Ease `value` toward `target`. */
export const stepCurtains = (s: CurtainState, dt: number) => {
  s.value += (s.target - s.value) * (1 - Math.exp(-dt * 3.2))
  if (Math.abs(s.target - s.value) < 0.0005) s.value = s.target
}
