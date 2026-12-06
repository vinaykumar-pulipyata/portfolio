// The sky outside the window: colour weights for the lights, and the sun and the moon seen from the room.
// The window itself is drawn by the sky shader (skyShader.ts); the positions come from astro.ts.
import { composeInWindow, heavens, toRoom } from './astro'

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export interface SkyState {
  /** Hours since midnight, local time. */
  hour: number
  /** Height of the sun: the sine of its real altitude, 1 overhead, 0 on the horizon, negative at night. */
  sun: number
  day: number
  dusk: number
  night: number
  /** Moon phase: 0 new, 0.5 full. */
  moonPhase: number
  /** Where the sun and the moon are drawn in the window (unit vectors in the room), and which is up. */
  sunDir: RGB
  moonDir: RGB
}

export function skyAt(date: Date): SkyState {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  const h = heavens(date)
  const sun = Math.sin(h.sun.alt)
  const day = smooth(0.05, 0.4, sun)
  const night = 1 - smooth(-0.3, 0, sun)
  const dusk = Math.max(0, 1 - day - night)
  const [sa, sz] = composeInWindow(h.sun.alt, h.sun.az)
  const [ma, mz] = composeInWindow(h.moon.alt, h.moon.az, true)
  return { hour, sun, day, dusk, night, moonPhase: h.moonPhase, sunDir: toRoom(sa, sz), moonDir: toRoom(ma, mz) }
}

/** Blend three colours by the day / dusk / night weights. */
export function blend(s: SkyState, day: string, dusk: string, night: string): RGB {
  const d = hex(day)
  const u = hex(dusk)
  const n = hex(night)
  const sum = s.day + s.dusk + s.night || 1
  return [0, 1, 2].map((i) => (d[i] * s.day + u[i] * s.dusk + n[i] * s.night) / sum) as RGB
}

/** How the room is lit from the sky right now: the sun (or the moon at night) shining in through the window, a front fill, and the sky's fill. */
export function lightingAt(s: SkyState) {
  // light comes from the body that is up: the sun by day, the moon at night (kept a little above the horizon so it reaches into the room)
  const from = s.sun > -0.05 ? s.sunDir : s.moonDir
  const dir: RGB = [Math.max(0.2, from[0]), Math.max(0.2, from[1]), from[2]]
  const len = Math.hypot(...dir)
  return {
    key: blend(s, '#fff1e0', '#ffb88a', '#8da4d8'),
    keyI: 1.3 * s.day + 1.0 * s.dusk + 0.6 * s.night,
    hemiI: 0.3 * s.day + 0.24 * s.dusk + 0.18 * s.night,
    sunDir: [dir[0] / len, dir[1] / len, dir[2] / len] as RGB,
    sun: blend(s, '#fff3dc', '#ff9f6b', '#9fb6ff'),
    sunI: 3.4 * s.day + 2.4 * s.dusk + 0.5 * s.night,
  }
}
