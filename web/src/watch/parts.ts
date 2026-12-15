// Small geometry builders for the watch: gears, flat outlines, hands, bridges. Units are millimetres; Y is up out of the dial and
// 12 o'clock is toward -Z, so a flat outline given as (x, z) lies in the dial's plane the way you see it from above.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const TAU = Math.PI * 2

/** Join geometries into one (they are made non-indexed first, and reduced to the attributes they all share). */
export function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') n.deleteAttribute(name)
    return n
  })
  const m = mergeGeometries(list, false)
  if (!m) throw new Error('could not merge geometries')
  return m
}

const extrudeFlat = (shape: THREE.Shape, depth: number, bevel = 0) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 24 })
  g.rotateX(-Math.PI / 2) // the outline's y becomes -z; the extrusion goes up (+y)
  g.translate(0, -depth / 2, 0)
  return g
}

/** An outline given as [x, z] points, extruded up by `th` and centred on y = 0. */
export function flat(points: [number, number][], th: number, bevel = 0): THREE.BufferGeometry {
  const s = new THREE.Shape()
  points.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  return extrudeFlat(s, th, bevel)
}

/** A flat disc or ring (outer radius r, optional hole), `th` thick, centred on y = 0. */
export function disc(r: number, th: number, hole = 0, seg = 64): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.absarc(0, 0, r, 0, TAU, false)
  if (hole > 0) {
    const h = new THREE.Path()
    h.absarc(0, 0, hole, 0, TAU, true)
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: seg })
  g.rotateX(-Math.PI / 2)
  g.translate(0, -th / 2, 0)
  return g
}

/** A gear: `teeth` teeth between the root radius and the tip radius, `th` thick, an optional hole, centred on y = 0. */
export function gear(teeth: number, rTip: number, rRoot: number, th: number, hole = 0): THREE.BufferGeometry {
  const s = new THREE.Shape()
  const p = TAU / teeth
  for (let i = 0; i < teeth; i++) {
    const a = i * p
    const pts: [number, number][] = [[rRoot, 0], [rRoot, 0.18], [rTip, 0.34], [rTip, 0.66], [rRoot, 0.82]]
    for (const [r, f] of pts) {
      const x = Math.cos(a + f * p) * r
      const y = Math.sin(a + f * p) * r
      if (i === 0 && f === 0) s.moveTo(x, y)
      else s.lineTo(x, y)
    }
  }
  s.closePath()
  if (hole > 0) {
    const h = new THREE.Path()
    h.absarc(0, 0, hole, 0, TAU, true)
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, -th / 2, 0)
  return g
}

/** A hand: an outline given as [x, length] points (length toward 12 o'clock), `th` thick, centred on y = 0, turning about the origin. */
export function hand(points: [number, number][], th: number): THREE.BufferGeometry {
  const s = new THREE.Shape()
  points.forEach(([x, l], i) => (i ? s.lineTo(x, l) : s.moveTo(x, l)))
  return extrudeFlat(s, th)
}

/** A cylinder standing on the dial's plane, moved to (x, y, z). */
export function cyl(r: number, h: number, x = 0, y = 0, z = 0, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, seg)
  g.translate(x, y, z)
  return g
}

/** A bar from (x1, z1) to (x2, z2), `w` wide and `th` thick, centred on height y. */
export function bar(x1: number, z1: number, x2: number, z2: number, w: number, th: number, y = 0): THREE.BufferGeometry {
  const len = Math.hypot(x2 - x1, z2 - z1)
  const g = new THREE.BoxGeometry(len, th, w)
  g.rotateY(-Math.atan2(z2 - z1, x2 - x1))
  g.translate((x1 + x2) / 2, y, (z1 + z2) / 2)
  return g
}

/** A bridge: round pads at the given points (x, z, radius) joined by bars, `th` thick, centred on height y. */
export function bridge(pads: [number, number, number][], links: [number, number][], th: number, y: number, barW = 2.6): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = pads.map(([x, z, r]) => cyl(r, th, x, y, z))
  for (const [a, b] of links) geos.push(bar(pads[a][0], pads[a][1], pads[b][0], pads[b][1], barW, th, y))
  return merge(geos)
}

/** A flat spiral, like a hairspring: `turns` turns from radius r0 to r1, drawn with a thin tube. */
export function spiral(r0: number, r1: number, turns: number, tube: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = []
  const n = Math.round(turns * 40)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = t * turns * TAU
    const r = r0 + (r1 - r0) * t
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, tube, 4, false)
}
