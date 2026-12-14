// Where the laptop's screen is in the window right now, as four corners in pixels (top left, top right, bottom right,
// bottom left). The camera writes it every frame; the page reads it to glue the portfolio onto the screen, so the
// portfolio stays on the laptop's screen whether the camera is leaning in or sitting back at the desk.
//
// This file has NO three.js import on purpose: the page (LaptopFrame) reads it, and a phone that never builds the 3D room must not
// download three.js just for a few numbers. The three.js parts that write to it are in screenQuad.ts.

export const screenQuad = {
  corners: new Float32Array(8),
  valid: false,
  /** True while the page sits BEHIND the canvas (the display is on, but the camera is at the desk): the screen is then a window
   * cut through the picture, so anything held up in front of the laptop covers the page instead of letting it show through. */
  hole: false,
}

/**
 * The CSS transform that maps a box of w x h pixels (top-left origin) onto the four corners: a perspective warp,
 * so the page lies on the screen as the camera sees it.
 */
export function quadToMatrix3d(c: Float32Array, w: number, h: number): string {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = c
  // unit square -> quad (the projective mapping)
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const dy3 = y0 - y1 + y2 - y3
  const det = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / det
  const hh = (dx1 * dy3 - dx3 * dy1) / det
  const a = x1 - x0 + g * x1
  const b = x3 - x0 + hh * x3
  const d = y1 - y0 + g * y1
  const e = y3 - y0 + hh * y3
  // then from pixels of the box to the unit square (divide by w and h); CSS wants it column by column
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`
}
