// How the watch comes apart: the kind of every part, and the vertical order of the exploded stack.
//
// HONESTY NOTE. The geometry is built from product photographs of the Seiko 5 Sports SRPJ45K1, not from manufacturer drawings. All
// dimensions are approximate, and the movement's internal layout (the gear train, bridges and so on) is an illustrative model of an
// automatic day-date movement, not a copy of Seiko's calibre. The only manufacturer-published facts it follows are the calibre's (4R36:
// automatic, 24 jewels, 21,600 vibrations per hour, about 41 hours of power reserve); the clock's six steps a second come from the last.

export type Kind =
  | 'bracelet-link' | 'bracelet-pin' | 'end-link' | 'clasp-base' | 'clasp-cover' | 'clasp-hinge'
  | 'bezel' | 'bezel-insert' | 'crystal' | 'case' | 'crown' | 'crown-stem' | 'caseback' | 'caseback-seal'
  | 'hour-indices' | 'minute-track' | 'dial' | 'day-window' | 'day-disc' | 'date-disc' | 'hour-hand' | 'minute-hand' | 'second-hand' | 'pinion'
  | 'main-plate' | 'barrel' | 'center-wheel' | 'third-wheel' | 'fourth-wheel' | 'escape-wheel' | 'pallet-fork' | 'balance' | 'barrel-bridge'
  | 'train-bridge' | 'pallet-bridge' | 'balance-cock' | 'auto-bridge' | 'rotor' | 'winding-gear' | 'jewel' | 'screw'

/** The vertical order of the stack when the watch explodes. `y` is the part's centre when assembled; `to` is where it goes (mm). */
export const LAYERS: Partial<Record<Kind, { y: number; to: number }>> = {
  'bezel-insert': { y: 6.2, to: 48 },
  bezel: { y: 4.6, to: 41 },
  crystal: { y: 2.9, to: 34 },
  'second-hand': { y: 1.7, to: 29 },
  'minute-hand': { y: 1.4, to: 26 },
  'hour-hand': { y: 1.1, to: 23 },
  pinion: { y: 1.4, to: 20 },
  'hour-indices': { y: 0.95, to: 16.5 },
  'day-window': { y: 0.7, to: 14 },
  'minute-track': { y: 0.75, to: 12 },
  dial: { y: 0.5, to: 9 },
  'date-disc': { y: 0, to: 5 },
  'day-disc': { y: -0.3, to: 2.5 },
  'main-plate': { y: -0.9, to: -8 },
  barrel: { y: -1.9, to: -14 },
  'center-wheel': { y: -1.9, to: -14 },
  'third-wheel': { y: -1.9, to: -14 },
  'fourth-wheel': { y: -1.9, to: -14 },
  'escape-wheel': { y: -1.9, to: -14 },
  'pallet-fork': { y: -1.9, to: -14 },
  balance: { y: -1.9, to: -14 },
  'barrel-bridge': { y: -2.9, to: -20 },
  'train-bridge': { y: -2.9, to: -20 },
  'pallet-bridge': { y: -2.9, to: -20 },
  'balance-cock': { y: -2.9, to: -20 },
  jewel: { y: -3.35, to: -23.5 },
  screw: { y: -3.35, to: -22 },
  'winding-gear': { y: -3.4, to: -27 },
  'auto-bridge': { y: -3.75, to: -31 },
  rotor: { y: -4.5, to: -36 },
  'caseback-seal': { y: -5.2, to: -41 },
  caseback: { y: -5.9, to: -46 },
}
