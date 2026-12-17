// Timing and easing for the camera journey (seconds).

/** The walk-in after the boot screen: walk toward the window, pause, turn left to the desk, settle. */
export const WALK_T = 2.5 // walking from the entrance to the window
export const PAUSE_T = 0.4 // standing still at the window
export const TURN_T = 1.5 // the slow turn to the left
export const SETTLE_T = 0.6 // holding still before the walk counts as finished
export const WALK_TOTAL = WALK_T + PAUSE_T + TURN_T + SETTLE_T
export const WALK_BACK = 20 // how far back from the desk's line the visitor enters (scene units)

/** After a click on the closed laptop: the lid lifts, the screen wakes, and the camera moves in on it. */
export const LID_START = 0.15 // the visitor has just clicked, so the lid answers almost at once
export const CAM_START = LID_START + 0.85 // the camera starts moving while the lid is still settling
export const CAM_DUR = 2.3
export const TOTAL = CAM_START + CAM_DUR

/** How far the lid cracks open when the pointer rests on the closed laptop (radians, about 5 degrees). */
export const HOVER_CRACK = (5 * Math.PI) / 180

// The lid is a damped spring: it lifts quickly, eases into the stop and overshoots by about a degree,
// like a hinge with friction. zeta < 1 gives the overshoot; omega sets the speed.
const ZETA = 0.82
const OMEGA = 4.6

/** Step response of the damped spring: 0 at rest, rising to 1 with a slight overshoot. */
export const lidSpring = (t: number) => {
  if (t <= 0) return 0
  const wd = OMEGA * Math.sqrt(1 - ZETA * ZETA)
  return 1 - Math.exp(-ZETA * OMEGA * t) * (Math.cos(wd * t) + ((ZETA * OMEGA) / wd) * Math.sin(wd * t))
}

/** How far to pull the final camera back on narrower screens, so the whole desk stays in frame. */
export const startFit = (aspect: number) => Math.min(2.2, Math.max(1, 1.4 / aspect))

export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
/**
 * The camera's ease for moving in on the laptop and back out: quintic "smootherstep", which starts and stops with no acceleration at all.
 * Its fastest moment is 1.9 times the average speed (the cubic ease it replaces reached 3.0 times), so the move is gentler and has no jolt.
 */
export const easeCamera = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * t * (t * (6 * t - 15) + 10)
}
/** A gentle sine ease: slow start, slow stop. */
export const sineInOut = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
