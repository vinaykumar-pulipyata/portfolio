// How the laptop's screen sits in the window once you lean in: it fills the window, edge to edge, with the portfolio drawn inside it. Shared by the camera (where it stops) and the
// page (where the portfolio goes), so they always agree.
import { SCREEN } from './laptop/dims'

export const FOV = 44 // the camera's vertical field of view, degrees
/** The size the portfolio is laid out at; it is scaled down to fit the laptop's screen. */
export const DESIGN = { w: 1440, h: Math.round((1440 * SCREEN.h) / SCREEN.w) }
/** Narrower windows (phones) get the portfolio full screen, as before: it would be too small to read inside the laptop. */
const EMBED_MIN_WIDTH = 900
/** The shortest window the laptop's screen is used in (shorter ones, a phone on its side, get the full-screen page). */
const EMBED_MIN_HEIGHT = 500

/** Whether the laptop's screen can show the portfolio at this window size. */
export const canEmbed = (width: number, height: number) => width >= EMBED_MIN_WIDTH && height >= EMBED_MIN_HEIGHT

const tanHalf = () => Math.tan((FOV * Math.PI) / 360)

/**
 * How far the camera stands from the screen (scene units) when leaning in: close enough for the screen to fill the whole window, with
 * nothing of the laptop's frame left in view (the screen runs off the edge in the one direction the window's shape does not match).
 */
export function engagedDistance(aspect: number) {
  const t = tanHalf()
  return Math.min(SCREEN.h / (2 * t), SCREEN.w / (2 * t * aspect))
}

/** Where the laptop's screen is in the window, in pixels, once the camera has leaned in. */
export function screenRect(width: number, height: number) {
  const d = engagedDistance(width / height)
  const pxPerUnit = height / 2 / (d * tanHalf())
  const w = SCREEN.w * pxPerUnit
  const h = SCREEN.h * pxPerUnit
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}
