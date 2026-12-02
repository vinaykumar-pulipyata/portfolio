// Dimensions in scene units. The lid pivots on the back edge of the base.
export const BASE = { w: 3.2, h: 0.12, d: 2.2 }
export const LID = { w: 3.2, h: 0.08, d: 2.1 }
export const SCREEN = { w: 2.9, h: 1.9 }
export const OPEN_ANGLE = (105 * Math.PI) / 180

/** World position of the lid hinge. */
export const HINGE_Y = BASE.h
export const HINGE_Z = -BASE.d / 2
