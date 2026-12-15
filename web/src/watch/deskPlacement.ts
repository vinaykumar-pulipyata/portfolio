// Where the Seiko is on the desk and in your hands (scene units: 1 = 100 mm; the watch itself is built in millimetres).
export const MM = 0.01

/** The watch stands on its bracelet at (x, z), straight: its dial faces straight out of the desk, square to the edge. The stand is square too. */
export const WATCH_AT: [number, number] = [-3.2, -1.75] // a unit further back than before (it was at z = -0.75)
export const YAW = 0
/** On the stand it is leaned back 20 degrees (0 is the dial facing straight out): the dial looks up a little. The lean is about the cushion's axis, so the loop stays round the cushion. */
export const TILT = (20 * Math.PI) / 180

/** The stand: a walnut plinth with two steel cheeks that hold a cushion in the bracelet's loop. Sizes in scene units, in the stand's own frame. */
export const STAND = {
  plinth: { w: 0.95, h: 0.14, d: 0.64, z: -0.23 }, // z: its centre, behind the dial (the loop reaches 51 mm behind it)
  cushion: { z: -0.255, half: 0.13, ry: 0.24, rz: 0.19 }, // the cushion fills the bracelet's loop (in mm: 24 x 19, 26 wide)
  cheek: { x: 0.145, t: 0.035, halfZ: 0.13 },
}
/**
 * The height of the cushion's axis (the pivot of the lean): the plinth's top plus 30.6 mm, which is how far below the axis the bracelet's loop
 * reaches once the watch is leaned back 20 degrees (measured on the model by `npm run selftest:watch`; it is 32.3 mm when upright).
 */
export const PIVOT_Y = STAND.plinth.h + 0.3061 + 0.004

/** Where the dial's centre is when it is leaned back: from the axis, 25.5 mm out along the (tilted) line to the dial. */
export const REST_POS: [number, number, number] = [
  WATCH_AT[0] + Math.sin(YAW) * 0.255 * Math.cos(TILT),
  PIVOT_Y + 0.255 * Math.sin(TILT),
  WATCH_AT[1] + STAND.cushion.z + Math.cos(YAW) * 0.255 * Math.cos(TILT),
]

/** In your hands. The exploded watch is about 107 mm tall and 130 mm deep; assembled it is about 65 mm tall. */
/**
 * Held, it keeps the same lean as on the stand: the dial looks up 20 degrees (a negative turn about the horizontal axis), square to you in
 * the 3D view. Exploded, it is also turned to the side (yaw) so the stack opens out where it can be seen.
 */
export const HELD = { scale3d: 0.032, scaleExploded: 0.02, distance: 4.0, yaw3d: 0, yawExploded: -0.85, pitch3d: -TILT, pitchExploded: -TILT, lift: 20 }

/** The contact shadow under the plinth (x, z, size, turn). */
export const STAND_SHADOW = {
  x: WATCH_AT[0] + STAND.plinth.z * Math.sin(YAW),
  z: WATCH_AT[1] + STAND.plinth.z * Math.cos(YAW),
  w: STAND.plinth.w * 1.2,
  d: STAND.plinth.d * 1.25,
  yaw: YAW,
}
