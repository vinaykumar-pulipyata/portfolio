// The geometry of the display case and the motion of the gel inside it. Pure maths, shared by the water, the ship and
// the bubbles, so they all agree about where the surface is. Units are the display's own (the case is 5.5 wide).

export const TANK = { w: 5.5, h: 4.6, d: 2.8, glass: 0.12 }
/** The space inside the glass: the floor is the top of the base, and the lid is one thickness of glass. */
export const INNER = { w: TANK.w - 2 * TANK.glass, h: TANK.h - TANK.glass, d: TANK.d - 2 * TANK.glass }
/** The mean height of the gel's surface above the base. */
export const LEVEL = 1.6

/** What the ship does to the surface around it. */
export interface Disturbance {
  x: number
  z: number
  /** How fast the ship is rising or falling: a heaving hull sends out stronger ripples. */
  vy: number
  /** The way the bow points, radians about y (the ripples are longer along the hull). */
  yaw: number
}

/**
 * The height of the gel's surface at (x, z) at time t seconds. A slow swell rolls the length of the case, over it a second
 * swell at an angle, a cross chop, small ripples and a little turbulence (so it never repeats obviously); the ship sends
 * rings out from the hull. `surge` (0 to 1) swells the big wave for a while when the display is clicked.
 */
export function waveHeight(x: number, z: number, t: number, ship?: Disturbance, surge = 0): number {
  let h = 0.26 * (1 + 0.9 * surge) * Math.sin(0.9 * x - 0.85 * t + 0.35 * z)
  h += 0.1 * (1 + 0.5 * surge) * Math.sin(1.9 * x + 1.3 * z - 1.4 * t + 1.2)
  h += 0.06 * Math.sin(3.1 * z - 1.1 * x + 1.9 * t)
  h += 0.025 * Math.sin(6.3 * x + 4.7 * z - 3.2 * t)
  h += 0.012 * Math.sin(11 * x - 4 * t) * Math.sin(9 * z + 3 * t)
  if (ship) {
    const c = Math.cos(ship.yaw)
    const s = Math.sin(ship.yaw)
    const dx = x - ship.x
    const dz = z - ship.z
    const along = (dx * c - dz * s) / 1.4 // elongated along the hull
    const across = (dx * s + dz * c) / 0.6
    const r = Math.hypot(along, across)
    // rings going out from the hull; none under the hull itself, so the gel never heaps up over the deck
    const clear = Math.min(1, Math.max(0, (r - 0.9) / 0.9))
    h += Math.min(0.05, 0.014 + 0.12 * Math.abs(ship.vy)) * clear * Math.exp(-r * 0.9) * Math.sin(8.5 * r - 4.2 * t)
  }
  return LEVEL + h
}

/** Critically-damped-ish spring: moves `value` toward `target` with some inertia. Returns the new [value, velocity]. */
export function spring(value: number, velocity: number, target: number, stiffness: number, damping: number, dt: number): [number, number] {
  const a = stiffness * (target - value) - damping * velocity
  const v = velocity + a * dt
  return [value + v * dt, v]
}
