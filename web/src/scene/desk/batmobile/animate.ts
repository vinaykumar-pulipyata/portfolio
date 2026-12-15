// Per-frame behaviour of the Tumbler, as plain functions (they run every frame and change the scene's objects directly).
import * as THREE from 'three'
import { clamp01, easeInOut, smoothstep } from '../../motion'
import type { Tumbler } from './build'
import { newSfx, syncSound, type Sfx } from './sound'
import { HATCH_OPEN, HELD_DISTANCE, HELD_LIFT, HELD_SCALE, REST, REST_YAW, SCALE } from './config'

export interface Sim {
  p: number // how far the wake-up sequence has got, 0..1
  yawUser: number // how far the visitor has turned the car by dragging
  pitchUser: number // and tipped it
  drag: number // how far the pointer has moved since it went down, in pixels (a click is a press that barely moves)
  rest: THREE.Quaternion
  look: THREE.Object3D
  fwd: THREE.Vector3
  target: THREE.Vector3
  q: THREE.Quaternion
  yaw: THREE.Quaternion
  pitch: THREE.Quaternion
  right: THREE.Vector3
  up: THREE.Vector3
  restPos: THREE.Vector3
  sfx: Sfx
}
export const newSim = (): Sim => ({
  p: 0,
  yawUser: 0,
  pitchUser: 0,
  drag: 0,
  rest: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, REST_YAW, 0)),
  look: new THREE.Object3D(),
  fwd: new THREE.Vector3(),
  target: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  yaw: new THREE.Quaternion(),
  pitch: new THREE.Quaternion(),
  right: new THREE.Vector3(1, 0, 0),
  up: new THREE.Vector3(0, 1, 0),
  restPos: new THREE.Vector3(...REST),
  sfx: newSfx(),
})

export const toggle = (r: { current: boolean }) => {
  r.current = !r.current
}
export const release = (r: { current: boolean }) => {
  r.current = false
}

export const startDrag = (s: Sim) => {
  s.drag = 0
}

/** The visitor drags the held car: turn it about its vertical axis, tip it a little. */
export function dragBy(s: Sim, dx: number, dy: number) {
  s.drag += Math.abs(dx) + Math.abs(dy)
  s.yawUser += dx * 0.011
  s.pitchUser = Math.max(-0.9, Math.min(0.9, s.pitchUser + dy * 0.008))
}

/** Ease the car between its place on the desk and the middle of the view, turning slowly while it is held. */
export function carry(g: THREE.Group, s: Sim, on: boolean, camera: THREE.Camera, dt: number) {
  const k = 1 - Math.exp(-dt * 4.5)
  if (on) {
    camera.getWorldDirection(s.fwd)
    s.target.copy(camera.position).addScaledVector(s.fwd, HELD_DISTANCE)
    s.target.y -= HELD_LIFT * HELD_SCALE
    s.look.position.copy(s.target)
    s.look.lookAt(camera.position.x, s.target.y, camera.position.z)
    s.yaw.setFromAxisAngle(s.up, Math.PI + 0.55 + s.yawUser) // nose toward you in three-quarter view; the visitor turns it from there
    s.pitch.setFromAxisAngle(s.right, s.pitchUser)
    s.q.copy(s.look.quaternion).multiply(s.pitch).multiply(s.yaw)
  } else {
    s.yawUser = 0
    s.pitchUser = 0
    s.q.copy(s.rest)
  }
  g.position.lerp(on ? s.target : s.restPos, k)
  g.quaternion.slerp(s.q, k)
  g.scale.setScalar(g.scale.x + ((on ? HELD_SCALE : SCALE) - g.scale.x) * k)
}

/** The wake-up sequence: lights, hatch, fins, turbine, mist. It runs backwards, and faster, when the car is put down. */
export function runSequence(t: Tumbler, s: Sim, on: boolean, dt: number, time: number, px: number) {
  s.p = clamp01(s.p + (on ? dt / 3.6 : -dt / 1.6))
  const p = s.p
  const lights = smoothstep(0, 0.12, p)
  const hatch = easeInOut(smoothstep(0.14, 0.58, p))
  const fins = smoothstep(0.3, 0.62, p)
  const turbine = smoothstep(0.5, 0.8, p)
  const mist = smoothstep(0.72, 0.96, p)
  const dash = smoothstep(0.05, 0.3, p)

  const m = t.mats
  m.head.emissiveIntensity = 5 * lights
  m.aux.emissiveIntensity = 2.6 * lights
  m.tail.emissiveIntensity = 2.4 * lights
  m.dash.emissiveIntensity = 2.4 * dash
  m.turbine.emissiveIntensity = 4.5 * turbine
  for (const sp of t.spots) sp.intensity = 6 * lights
  t.turbineLight.intensity = 2.4 * turbine
  t.dashLight.intensity = 0.7 * dash

  t.hatch.rotation.x = HATCH_OPEN * hatch // the lid lifts at the front, hinged at the rear
  t.flare.opacity = 0.85 * lights
  for (const f of t.fins) f.group.rotation.z = f.base - f.side * 0.22 * fins

  const roll = 1.6 * smoothstep(0.1, 0.4, p)
  for (const w of t.wheels) w.group.rotation.x += w.dir * roll * dt
  t.rotor.rotation.z += dt * 16 * turbine
  t.mist.update(time, mist * turbine, px)
  syncSound(s.sfx, on, p, lights, hatch, turbine, mist * turbine)
}
