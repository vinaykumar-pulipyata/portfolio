// Radial tick marks: hundreds of fine lines on a circle, in the lengths of a precision scale. Every tick is placed by angle:
// minor ticks every step, a medium one every 5th, a major one every 10th (longer), and an emphasised one every 50th.
import * as THREE from 'three'
import { LineBuilder, TAU } from './geometry'

export interface TickScale {
  /** The circle the ticks stand on. */
  radius: number
  count: number
  /** 1 for ticks pointing outward from the circle, -1 inward. */
  dir: 1 | -1
  /** Scales all the lengths (the ring's neighbours are close, so the inner scales are finer). */
  size?: number
}

export const TICK = { minor: 0.035, medium: 0.09, major: 0.16, emphasis: 0.24 }

/** The ticks of one scale, with the base circle. */
export function buildTicks(b: LineBuilder, s: TickScale, z = 0) {
  const k = (s.size ?? 1) * s.dir
  for (let i = 0; i < s.count; i++) {
    const a = (i / s.count) * TAU
    const emphasised = i % 50 === 0
    const major = i % 10 === 0
    const medium = i % 5 === 0
    const len = emphasised ? TICK.emphasis : major ? TICK.major : medium ? TICK.medium : TICK.minor
    const alpha = emphasised ? 1 : major ? 0.8 : medium ? 0.5 : 0.28
    b.radial(a, s.radius, s.radius + len * k, alpha, alpha * 0.85, z)
  }
  b.circle(s.radius, 0.35, { z, segments: Math.max(90, Math.round(s.count / 2)) })
}

/** A group holding one tick scale as a single draw call. */
export function tickMesh(s: TickScale, material: THREE.Material, z = 0): THREE.LineSegments {
  const b = new LineBuilder()
  buildTicks(b, s, z)
  return new THREE.LineSegments(b.build(), material)
}
