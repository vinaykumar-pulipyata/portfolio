import type { RefObject } from 'react'
import { skyAt } from './sky'

/** The wall LED light: it comes on by itself when it gets dark, and a click overrides that. */
export interface LedState {
  /** The visitor's choice (true on, false off), or null to follow the time of day. */
  manual: boolean | null
  /** Whether the time of day calls for light. */
  auto: boolean
  /** How lit it is right now, 0 to 1. */
  value: number
  /** When `auto` was last worked out (ms). */
  checked: number
}

export const newLed = (): LedState => ({ manual: null, auto: skyAt(new Date()).day < 0.5, value: 0, checked: Date.now() })

export const toggleLed = (s: RefObject<LedState>) => {
  s.current.manual = !(s.current.manual ?? s.current.auto)
}

/** Ease the light toward on or off (a plain function: it runs every frame and mutates shared state). */
export const stepLed = (s: LedState, dt: number) => {
  const now = Date.now()
  if (now - s.checked > 5000) {
    s.checked = now
    s.auto = skyAt(new Date(now)).day < 0.5
  }
  const target = (s.manual ?? s.auto) ? 1 : 0
  s.value += (target - s.value) * (1 - Math.exp(-dt * 5))
  if (Math.abs(target - s.value) < 0.002) s.value = target
}
