import { ExtrudeGeometry, Path, Shape, type BufferGeometry } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Rounded-rectangle outline in the XY plane (works for a Shape and for a hole Path). */
const roundedRect = <T extends Path>(p: T, w: number, h: number, r: number, cx = 0, cy = 0): T => {
  const x = cx - w / 2
  const y = cy - h / 2
  p.moveTo(x + r, y)
  p.lineTo(x + w - r, y)
  p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  p.lineTo(x + w, y + h - r)
  p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  p.lineTo(x + r, y + h)
  p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  p.lineTo(x, y + r)
  p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return p
}

export interface SlabOptions {
  w: number
  d: number
  h: number
  /** Corner radius of the outline, seen from above. */
  radius: number
  /** Fillet on the top and bottom edges. */
  bevel: number
  /** An optional rectangular opening, centred at (x, z). Its size is the opening at mid-thickness. */
  hole?: { w: number; d: number; r: number; x: number; z: number }
}

/**
 * A manufactured-looking slab: rounded corners in plan, filleted top and bottom edges, optional
 * pocket. Centred on x and z, resting on y = 0, `h` tall. Built as a bevelled extrusion, then given
 * creased normals so the fillets shade smoothly while the flat faces stay flat.
 */
export function slab({ w, d, h, radius, bevel, hole }: SlabOptions): BufferGeometry {
  // ExtrudeGeometry bevels outward, so the outline is drawn smaller by the bevel size.
  const shape = roundedRect(new Shape(), w - 2 * bevel, d - 2 * bevel, Math.max(bevel * 0.2, radius - bevel))
  if (hole) {
    // plan y maps to scene -z after the rotation below
    shape.holes.push(roundedRect(new Path(), hole.w + 2 * bevel, hole.d + 2 * bevel, hole.r + bevel, hole.x, -hole.z))
  }
  const geo = new ExtrudeGeometry(shape, {
    depth: Math.max(0.0001, h - 2 * bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
    steps: 1,
  })
  geo.rotateX(-Math.PI / 2) // extrusion axis (z) becomes up (y)
  geo.translate(0, bevel, 0) // sit on y = 0
  return toCreasedNormals(geo, 0.6) // smooth across about 34 degrees, crisp beyond
}
