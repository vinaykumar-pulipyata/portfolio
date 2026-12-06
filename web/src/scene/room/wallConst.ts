// The room, in scene units (1 unit = 100 mm: the room is about 2.9 m wide and 3.9 m long, 2.6 m high).
//
// The visitor enters at the left end (-x), walks +x toward the big window in the far wall, turns left
// (toward -z) and finds the wall-mounted desk on the left wall (z = -3). The workspace (desk, laptop,
// plants, clock) sits at the origin, with its desk-top at y = 0.
export const FLOOR_Y = -7.5
export const CEILING = 18.5
export const LEFT_X = -31 // the entrance end of the room, behind the camera at the start
export const WALL_X = 9 // the far wall, with the window: close to the desk's end, so the desk and the window are seen together as you walk in
export const PAUSE_DIST = 16 // where the visitor stops: this far from the window
export const WALL_Z = -3.0 // the left wall (as the visitor walks in), with the desk on it
/** The desk setup (laptop, clock, plants) sits this far toward the wall behind the desk, shifted from the desk's middle. */
export const SETUP_Z = -1.0
/** The laptop's x on the desk: 1 unit to the left of the desk's middle line. */
export const LAPTOP_X = -1
export const FRONT_Z = 26 // the right wall
export const ROOM_CENTER_Z = (WALL_Z + FRONT_Z) / 2

// the window, centred in the far wall
export const WIN_W = 12
export const WIN_BOTTOM = -2
export const WIN_TOP = 10
export const WIN_Z = 4 // pushed toward the corner where the far wall meets the desk's wall (the wall runs from z = -3)
