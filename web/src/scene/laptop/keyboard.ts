import { MM } from '../shared/units'
import { BASE, FOOT } from './dims'

// ---------------------------------------------------------------------------------------------
// Keyboard: 15 units wide, six rows, on an 18.2 mm pitch. Positions are in scene units.
// ---------------------------------------------------------------------------------------------

export const U = 18.2 * MM // key pitch
export const KEY_GAP = 3.2 * MM // gap between caps
export const KEY_H = 3.0 * MM // cap height
export const FN_ROW_D = 9.5 * MM // the function row is shorter

export const KB = {
  w: 15 * U,
  d: FN_ROW_D + 5 * U,
  z0: -BASE.d / 2 + 13 * MM, // back edge of the keyboard
  pocketW: 15 * U + 6 * MM,
  pocketD: FN_ROW_D + 5 * U + 6 * MM,
  /** Sunk floor of the pocket, so the keycaps end just below the deck and the lid clears them. */
  floorY: FOOT + BASE.h - 3.2 * MM,
  get centerZ() {
    return this.z0 + this.d / 2
  },
}

/** Rows of key widths in units (the last row's arrows are placed separately). */
const ROWS: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // Esc, F1-F12, two more
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2], // numbers and backspace (15 units)
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
  [1, 1, 1, 1.25, 6.5, 1.25], // modifiers and space; arrows follow
]

export interface Key {
  /** Centre, in scene units. */
  x: number
  z: number
  /** Cap size in plan. */
  w: number
  d: number
}

export function keyboardLayout(): Key[] {
  const keys: Key[] = []
  const left = -KB.w / 2
  let zBack = KB.z0

  ROWS.forEach((row, r) => {
    const rowD = r === 0 ? FN_ROW_D : U
    let x = left
    for (const wu of row) {
      keys.push({ x: x + (wu * U) / 2, z: zBack + rowD / 2, w: wu * U - KEY_GAP, d: rowD - KEY_GAP })
      x += wu * U
    }
    if (r === ROWS.length - 1) {
      // arrow cluster: left, a stacked pair of half-height keys, right (3 units in all)
      const half = (U - KEY_GAP) / 2 - 0.15 * MM
      keys.push({ x: x + U / 2, z: zBack + rowD / 2, w: U - KEY_GAP, d: rowD - KEY_GAP })
      keys.push({ x: x + 1.5 * U, z: zBack + rowD / 4 - 0.2 * MM, w: U - KEY_GAP, d: half })
      keys.push({ x: x + 1.5 * U, z: zBack + (3 * rowD) / 4 + 0.2 * MM, w: U - KEY_GAP, d: half })
      keys.push({ x: x + 2.5 * U, z: zBack + rowD / 2, w: U - KEY_GAP, d: rowD - KEY_GAP })
    }
    zBack += rowD
  })
  return keys
}

/** Trackpad, centred below the keyboard with a palm rest in front. */
export const TRACKPAD = { w: 130 * MM, d: 82 * MM, z: 56 * MM }

/** Speaker grille dots on both sides of the keyboard. */
export function grilleDots(): { x: number; z: number }[] {
  const dots: { x: number; z: number }[] = []
  for (const side of [-1, 1]) {
    for (let row = 0; row < 27; row++) {
      for (let col = -1; col <= 1; col++) {
        dots.push({ x: side * (KB.pocketW / 2 + (BASE.w / 2 - KB.pocketW / 2) / 2) + col * 3.2 * MM, z: KB.z0 + 5 * MM + row * 3.4 * MM })
      }
    }
  }
  return dots
}
