// How the laptop's screen sits in the window once you lean in: not filling it, but leaving the laptop's bezel and the
// desk around it in view, with the portfolio drawn inside the screen. Shared by the camera (where it stops) and the
// page (where the portfolio goes), so they always agree.
import { SCREEN } from './laptop/dims'

export const FOV = 44 // the camera's vertical field of view, degrees
/** The size the portfolio is laid out at; it is scaled down to fit the laptop's screen. */
export const DESIGN = { w: 1440, h: Math.round((1440 * SCREEN.h) / SCREEN.w) }
/** Narrower windows (phones) get the portfolio full screen, as before: it would be too small to read inside the laptop. */
export const EMBED_MIN_WIDTH = 900
/** The share of the window's width the laptop's screen fills when you lean in: 3% of empty space either side. */
export const SCREEN_FILL_W = 0.94
/** The most of the window's height it may fill, whatever the window's shape (so a wide window is not cropped top and bottom). */
export const SCREEN_FILL_H_MAX = 0.96

/**
 * The smallest share of the design width the page may be shown at inside the laptop's screen. It is a little below the share at
 * EMBED_MIN_WIDTH (0.94 * 900 / 1440 = 0.59), so the width rule above is unchanged; it only bites in short windows (about 515 px
 * tall or less: a phone on its side), where the laptop's screen would be too small to read and the dock would not fit. Those get
 * the full-screen page instead.
 */
export const EMBED_MIN_SCALE = 0.55

/**
 * The smallest window height the laptop's screen can be shown in: EMBED_MIN_SCALE of the design width, with the screen taking at most 96% of
 * the height (SCREEN_FILL_H_MAX) = 0.55 * 1440 / (0.96 * 292 / 183), rounded up. The CSS repeats it as `max-height: 517px` (desktop.css).
 */
export const EMBED_MIN_HEIGHT = 518

/** The media query for full-screen mode: the same cases in which canEmbed() is false for a window that is not too narrow (kept equal to desktop.css). */
export const FULL_SCREEN_QUERY = `(max-width: ${EMBED_MIN_WIDTH - 1}px), (max-height: ${EMBED_MIN_HEIGHT - 1}px)`

export const canEmbed = (width: number, height: number) => width >= EMBED_MIN_WIDTH && screenRect(width, height).w / DESIGN.w >= EMBED_MIN_SCALE

const tanHalf = () => Math.tan((FOV * Math.PI) / 360)

/** How far the camera stands from the screen (scene units) when leaning in. Without the portfolio inside, the screen fills the window. */
export function engagedDistance(aspect: number, embedded: boolean) {
  const t = tanHalf()
  const fit = Math.min(SCREEN.h / (2 * t), SCREEN.w / (2 * t * aspect))
  if (!embedded) return fit
  // stand far enough back for the screen to take 94% of the width, and for it to take no more than 96% of the height
  return Math.max(SCREEN.w / (2 * t * aspect) / SCREEN_FILL_W, SCREEN.h / (2 * t) / SCREEN_FILL_H_MAX)
}

/** Where the laptop's screen is in the window, in pixels, once the camera has leaned in. */
export function screenRect(width: number, height: number) {
  const d = engagedDistance(width / height, true)
  const pxPerUnit = height / 2 / (d * tanHalf())
  const w = SCREEN.w * pxPerUnit
  const h = SCREEN.h * pxPerUnit
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}
