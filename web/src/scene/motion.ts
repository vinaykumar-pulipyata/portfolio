// Timing and easing for the opening sequence (seconds).
export const LID_START = 0.15 // the visitor has just clicked, so the lid answers almost at once

/** How far the lid cracks open when the pointer rests on the closed laptop (radians, about 5 degrees). */
export const HOVER_CRACK = (5 * Math.PI) / 180
export const CAM_START = LID_START + 0.85 // the camera starts moving while the lid is still settling
export const CAM_DUR = 2.3
export const TOTAL = CAM_START + CAM_DUR

// The lid is a damped spring: it lifts quickly, eases into the stop and overshoots by about a degree,
// like a hinge with friction. zeta < 1 gives the overshoot; omega sets the speed.
export const ZETA = 0.82
export const OMEGA = 4.6

/** Step response of the damped spring: 0 at rest, rising to 1 with a slight overshoot. */
export const lidSpring = (t: number) => {
  if (t <= 0) return 0
  const wd = OMEGA * Math.sqrt(1 - ZETA * ZETA)
  return 1 - Math.exp(-ZETA * OMEGA * t) * (Math.cos(wd * t) + ((ZETA * OMEGA) / wd) * Math.sin(wd * t))
}

/** How far to pull the opening camera back on narrower screens, so the laptop and the desk around it stay in frame. */
export const startFit = (aspect: number) => Math.min(2.2, Math.max(1, 1.6 / aspect))

export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
