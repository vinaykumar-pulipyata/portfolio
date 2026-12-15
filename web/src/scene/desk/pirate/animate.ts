// The per-frame motion of the pirate-ship display, kept out of the component: the gel's surface, the ship riding it,
// the sails and flag, the bubbles. Plain functions on the objects `build` made.
import * as THREE from 'three'
import { startOcean } from '../../shared/sound'
import { fillFlag, fillSail, SHIP } from './shipParts'
import type { Display } from './build'
import { SHIP_SCALE } from './build'
import { INNER, LEVEL, spring, waveHeight, type Disturbance } from './waves'

const SX = 88
const SZ = 44

export interface Sim {
  x: number
  z: number
  y: number
  vy: number
  pitch: number
  vp: number
  roll: number
  vr: number
  yaw: number
  surge: number
  last: number
}
export const newSim = (): Sim => ({ x: 0.1, z: 0, y: LEVEL, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, yaw: 0.1, surge: 0, last: 0 })

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const disturbance = (s: Sim): Disturbance => ({ x: s.x, z: s.z, vy: s.vy, yaw: s.yaw })

/** Move the ship: sample the gel under five points of the hull and let damped springs follow. */
export function stepShip(s: Sim, t: number, dt: number) {
  s.surge = Math.max(0, s.surge - dt * 0.22)
  // a slow, never-quite-repeating drift about the middle of the case; the yaw follows it a little
  const tx = 0.28 * Math.sin(t * 0.11) + 0.1 * Math.sin(t * 0.23 + 1)
  const tz = 0.14 * Math.sin(t * 0.09 + 2)
  s.x += (tx - s.x) * Math.min(1, dt * 0.6)
  s.z += (tz - s.z) * Math.min(1, dt * 0.6)
  s.yaw += (0.12 * Math.sin(t * 0.13) + 0.5 * (tz - s.z) - s.yaw) * Math.min(1, dt * 0.8)

  const d = disturbance(s)
  const along = SHIP.L * SHIP_SCALE * 0.38
  const across = SHIP.beam * SHIP_SCALE * 0.5
  const c = Math.cos(s.yaw)
  const sn = Math.sin(s.yaw)
  // rotating (a, b) by yaw about y: x' = a cos + b sin, z' = -a sin + b cos
  const h = (a: number, b: number) => waveHeight(s.x + a * c + b * sn, s.z - a * sn + b * c, t, d, s.surge)
  const hF = h(along, 0)
  const hR = h(-along, 0)
  const hP = h(0, across)
  const hM = h(0, -across)
  const hC = h(0, 0)
  // ride on the highest of the five, with a little freeboard, so a crest never washes over the deck
  const centre = Math.max(hF, hR, hP, hM, hC) * 0.6 + ((hF + hR + hP + hM + hC * 2) / 6) * 0.4 + 0.05

  const dts = Math.min(dt, 1 / 30)
  ;[s.y, s.vy] = spring(s.y, s.vy, centre, 14, 5, dts)
  // the spring lags a sudden swell (a click makes it jump), which let the gel wash over the deck: the hull may never sit lower than
  // the highest crest under it less the deck's freeboard (0.126 up from the waterline, 0.02 of it taken by the group's offset)
  const floor = Math.max(hF, hR, hP, hM, hC) - 0.02
  if (s.y < floor) {
    s.y = floor
    if (s.vy < 0) s.vy = 0
  }
  const pitchT = clamp(Math.atan2(hF - hR, along * 2), -0.35, 0.35)
  const rollT = clamp(-Math.atan2(hP - hM, across * 2), -0.3, 0.3)
  ;[s.pitch, s.vp] = spring(s.pitch, s.vp, pitchT, 9, 3.5, dts)
  ;[s.roll, s.vr] = spring(s.roll, s.vr, rollT, 9, 3.5, dts)
}

/** Put the ship group where the simulation says. */
export function poseShip(g: THREE.Group, s: Sim) {
  g.position.set(s.x, s.y - 0.02, s.z)
  g.rotation.set(s.roll, s.yaw, s.pitch, 'YZX')
}

/** The gel's top surface and the four walls beneath it. */
export function updateWater(d: Display, s: Sim, t: number) {
  const dist = disturbance(s)
  const sp = d.gel.surface.attributes.position as THREE.BufferAttribute
  const xz = d.gel.surfaceXZ
  const n = sp.count
  for (let i = 0; i < n; i++) sp.setY(i, waveHeight(xz[i * 2], xz[i * 2 + 1], t, dist, s.surge))
  // normals from the neighbours (cheaper and smoother than recomputing from triangles)
  const nor = d.gel.surface.attributes.normal as THREE.BufferAttribute
  const W = SX + 1
  const sx = INNER.w / SX
  const sz = INNER.d / SZ
  for (let iy = 0; iy <= SZ; iy++) {
    for (let ix = 0; ix <= SX; ix++) {
      const i = iy * W + ix
      const l = sp.getY(iy * W + Math.max(0, ix - 1))
      const r = sp.getY(iy * W + Math.min(SX, ix + 1))
      const u = sp.getY(Math.max(0, iy - 1) * W + ix)
      const dn = sp.getY(Math.min(SZ, iy + 1) * W + ix)
      const dx = (r - l) / (sx * (ix === 0 || ix === SX ? 1 : 2))
      const dz = (dn - u) / (sz * (iy === 0 || iy === SZ ? 1 : 2))
      const len = Math.hypot(dx, 1, dz)
      nor.setXYZ(i, -dx / len, 1 / len, -dz / len)
    }
  }
  sp.needsUpdate = true
  nor.needsUpdate = true

  const wp = d.gel.walls.attributes.position as THREE.BufferAttribute
  const wxz = d.gel.wallXZ
  const rows = d.gel.wallRow
  let top = 0
  for (let i = 0; i < wp.count; i++) {
    if (rows[i] === 0) top = waveHeight(wxz[i * 2], wxz[i * 2 + 1], t, dist, s.surge)
    wp.setY(i, rows[i] * top)
  }
  wp.needsUpdate = true
}

const tmp = new THREE.Object3D()

/** Foam along the surface and a few bubbles rising through the gel. */
export function updateBubbles(d: Display, mesh: THREE.InstancedMesh, s: Sim, t: number) {
  const dist = disturbance(s)
  const halfX = INNER.w / 2 - 0.12
  const spanX = halfX * 2
  d.bubbles.forEach((b, i) => {
    let x = b.x
    let y: number
    if (b.kind === 0) {
      x = ((((b.x + b.speed * t + halfX) % spanX) + spanX) % spanX) - halfX
      y = waveHeight(x, b.z, t, dist, s.surge) + b.size * 0.35 + 0.01 * Math.sin(t * 1.5 + b.phase * 20)
    } else {
      const top = waveHeight(b.x, b.z, t, dist, s.surge) - 0.1
      const f = (b.y0 + b.rise * t) % 1
      y = 0.12 + f * (top - 0.12)
      x = b.x + 0.05 * Math.sin(t * 0.8 + b.phase * 30)
    }
    // keep clear of the hull
    const dx = x - s.x
    const dz = b.z - s.z
    const hide = Math.abs(dx) < 0.95 && Math.abs(dz) < 0.3 && b.kind === 0 && y > s.y - 0.1
    const sc = hide ? 0 : b.size
    tmp.position.set(x, y, b.z)
    tmp.scale.set(sc, sc * (b.kind === 0 ? 0.8 : 1), sc)
    tmp.updateMatrix()
    mesh.setMatrixAt(i, tmp.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
}

export function layoutDroplets(d: Display, mesh: THREE.InstancedMesh) {
  d.droplets.forEach((p, i) => {
    tmp.position.set(p.x, p.y, p.z)
    tmp.scale.set(p.r, p.r * 1.35, p.r * 0.45)
    tmp.updateMatrix()
    mesh.setMatrixAt(i, tmp.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
}

/** The sails belly and sway; the flag ripples. */
export function updateCloth(d: Display, t: number) {
  for (const s of d.sails) {
    const p = s.geo.attributes.position as THREE.BufferAttribute
    fillSail(s.spec, t, p.array as Float32Array)
    p.needsUpdate = true
    s.geo.computeVertexNormals()
  }
  const fp = d.flagGeo.attributes.position as THREE.BufferAttribute
  fillFlag(d.ship.flag, t, fp.array as Float32Array)
  fp.needsUpdate = true
  d.flagGeo.computeVertexNormals()
}

/** A click: the swell rises for a while. */
export function surge(s: Sim) {
  s.surge = 1
}

export function setCausticTime(d: Display, t: number) {
  d.mat.caustic.uniforms.uTime.value = t
}

// ---- being brought to the middle of the view, and put back ----
const HELD_SCALE = 0.42 // size while held
const HELD_DISTANCE = 3.8 // how far in front of the camera
const CENTRE_H = 2.9 // height of the case's middle above its feet (display units)

export interface Carry {
  rest: THREE.Vector3
  restQuat: THREE.Quaternion
  obj: THREE.Object3D
  fwd: THREE.Vector3
  target: THREE.Vector3
}
export const newCarry = (rest: [number, number, number], yaw: number): Carry => ({
  rest: new THREE.Vector3(...rest),
  restQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
  obj: new THREE.Object3D(),
  fwd: new THREE.Vector3(),
  target: new THREE.Vector3(),
})
export const toggle = (r: { current: boolean }) => {
  r.current = !r.current
}
export const release = (r: { current: boolean }) => {
  r.current = false
}

/** Ease the display between its place on the desk and the middle of the view (turned a little, to show its side). */
export function carry(g: THREE.Group, c: Carry, held: boolean, camera: THREE.Camera, restScale: number, dt: number) {
  const k = 1 - Math.exp(-dt * 4.5)
  let pos = c.rest
  let quat = c.restQuat
  let scale = restScale
  if (held) {
    camera.getWorldDirection(c.fwd)
    c.target.copy(camera.position).addScaledVector(c.fwd, HELD_DISTANCE)
    c.target.y -= CENTRE_H * HELD_SCALE
    c.obj.position.copy(c.target)
    c.obj.lookAt(camera.position.x, c.target.y, camera.position.z)
    pos = c.target
    quat = c.obj.quaternion
    scale = HELD_SCALE
  }
  g.position.lerp(pos, k)
  g.quaternion.slerp(quat, k)
  g.scale.setScalar(g.scale.x + (scale - g.scale.x) * k)
}

/** The sea plays while the ship is in your hands, and stops when it is back on the desk (a plain function: it runs every frame). */
export function syncOcean(stop: { current: (() => void) | null }, held: boolean) {
  if (held && !stop.current) stop.current = startOcean()
  else if (!held && stop.current) {
    stop.current()
    stop.current = null
  }
}
