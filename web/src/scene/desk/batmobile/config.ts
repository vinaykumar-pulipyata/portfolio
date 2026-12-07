// The Tumbler collectible: every dimension in one place. The model is built in centimetres (the reference toy is
// 27.5 x 15.5 x 9.5 cm); the scene shows it at `SCALE` world units per centimetre.
// Axes: X width, Y up, Z length. The nose points to -Z, the turbine to +Z. The origin is on the ground, on the centre line.

export const SCALE = 2 / 27.5 // world units per cm: the car is 2.0 long on the desk, twice the Black Pearl display's 1.0 width
export const REST: [number, number, number] = [2.0, 0, -1.0] // in front of the Black Pearl, with a gap to the laptop and to the plants
export const REST_YAW = Math.PI / 2 // parked side-on, nose to the left of the view (the visitor looks along -z, so +x is right)
export const HELD_SCALE = 0.1 // size while held in the middle of the view
export const HELD_DISTANCE = 4.0
export const HELD_LIFT = 4.6 // the car's visual centre height above its wheels, in cm (the carried car is centred on this)

export const FRONT_TYRE = { r: 2.3, w: 3.2, x: 2.9, z: -11.3 }
export const REAR_TYRE = { r: 3.3, w: 2.6, xs: [3.8, 6.4], z: 10.3 }

/** Cross-sections of the hull, nose to tail: [z, yBottom, wBottom, yFlank, wFlank, yShoulder, wShoulder, yTop, wTop]. */
export const SECTIONS: number[][] = [
  [-13.4, 2.0, 0.9, 2.8, 1.1, 3.4, 0.9, 3.6, 0.8],
  [-9.6, 1.6, 1.1, 3.0, 1.2, 4.0, 1.1, 4.4, 1.0],
  [-8.2, 1.4, 3.8, 3.0, 5.0, 4.4, 4.2, 5.0, 2.8],
  [-5.5, 1.3, 5.4, 3.5, 6.6, 5.2, 5.6, 6.1, 2.4],
  [-1.0, 1.3, 5.7, 3.8, 6.8, 5.84, 5.6, 6.73, 2.4],
  [3.0, 1.3, 5.7, 4.0, 6.8, 6.4, 5.6, 7.29, 2.4],
  [5.4, 1.3, 5.6, 4.4, 6.6, 7.6, 5.8, 8.2, 4.4],
]
/** The cockpit is open between these two z, across the whole shoulder: the roof is one lid, hinged across its rear edge:
 * sloped facets from the shoulder lines (x = ±wHinge) up to a flat plateau (±wTop wide on the hull's own sections). */
export const COCKPIT = { z0: -5.5, z1: 3.0, wTop: 2.4, wHinge: 5.6 }
export const HATCH_OPEN = 1.15 // radians the lid lifts at the front, hinged at the rear (about 66°)

export const COLORS = {
  armor: '#1b1c1e',
  armorSecondary: '#26282b',
  gunmetal: '#34383d',
  steel: '#8e949a',
  gold: '#b08a56',
  rubber: '#121212',
  rim: '#0b0b0c',
  glass: '#8fb3cc', // clear glass with a cool tint
  titanium: '#5d6168',
  copper: '#a1673a',
  headlight: '#dff1ff',
  turbine: '#6fb6ff',
  tail: '#ff2a1a',
  dash: '#7fd6ff',
}
