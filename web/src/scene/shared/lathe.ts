import * as THREE from 'three'

/** A shape revolved around the y axis from a (radius, height) profile: mugs, pots, vases. */
export const lathe = (profile: [number, number][], segments = 48) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  )
