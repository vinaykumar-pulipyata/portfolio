/**
 * Product spec: a generic 14-inch notebook with no brand marks, modelled in millimetres and
 * scaled to scene units (1 unit = 100 mm, see shared/units.ts).
 *
 * Assumptions (there is no reference photo, so these are typical values for the class):
 *  - body 312 x 221 mm, base 15 mm thick, lid 5.5 mm thick, aluminium unibody
 *  - 16:10 panel, 292 x 183 mm visible, 10 mm side bezels, 16 mm chin, 19.5 mm top bezel
 *  - 15-unit keyboard on an 18.2 mm pitch, sunk into a pocket so the lid clears the keys
 *  - rubber feet lift the body 1.2 mm; the closed lid hovers 1.2 mm above the deck
 */
import { MM } from '../shared/units'

export const BASE = { w: 312 * MM, h: 15 * MM, d: 221 * MM }
export const LID = { w: 312 * MM, h: 5.5 * MM, d: 221 * MM }
export const SCREEN = { w: 292 * MM, h: 183 * MM }

export const FOOT = 1.2 * MM // height of the rubber feet
export const GAP = 1.2 * MM // closed lid above the deck
export const BEZEL_DROP = 0.5 * MM // the black glass sits this far below the lid's inner face

/** Lid angle when fully open. */
export const OPEN_ANGLE = (108 * Math.PI) / 180

/** The hinge axis: back edge of the deck. The lid assembly rotates about it. */
export const HINGE_Y = FOOT + BASE.h
export const HINGE_Z = -BASE.d / 2

/** The visible screen, in the lid's own coordinates (y: out of the inner face, z: away from the hinge). */
export const SCREEN_Y = GAP - BEZEL_DROP - 0.02 * MM
export const SCREEN_Z = 16 * MM + SCREEN.h / 2 // 16 mm chin below the screen

/**
 * Where the screen's centre is and which way it faces once the lid is open by `angle` radians,
 * in scene space. The lid turns about the x axis by -angle.
 */
export function screenPose(angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return {
    cy: HINGE_Y + SCREEN_Y * c + SCREEN_Z * s,
    cz: HINGE_Z - SCREEN_Y * s + SCREEN_Z * c,
    ny: -c,
    nz: s,
  }
}
