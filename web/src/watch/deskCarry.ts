// Bringing the Seiko from its case to the middle of the view, and taking it apart there: plain functions that run every frame.
// It lifts toward you (the same easing as the other things you can pick up), turns to a three-quarter view, and then comes apart
// along its axis with the exploded view's own smooth curve; put back, it closes up first and goes home. Drag to turn it.
import * as THREE from 'three'
import { applyExploded, easeInOutCubic } from './exploded'
import { HELD, MM, REST_POS, TILT, YAW } from './deskPlacement'
import type { ComponentRegistry } from './registry'

export interface WatchSim {
  /** 0 on the desk, 1 in your hands (eased toward the target). */
  h: number
  /** The explosion, 0 to 1 (before easing). */
  p: number
  yawUser: number
  pitchUser: number
  /** How far the pointer has moved since it went down (a click barely moves). */
  drag: number
  restPos: THREE.Vector3
  restQuat: THREE.Quaternion
  look: THREE.Object3D
  fwd: THREE.Vector3
  target: THREE.Vector3
  q: THREE.Quaternion
  qYaw: THREE.Quaternion
  qPitch: THREE.Quaternion
  up: THREE.Vector3
  right: THREE.Vector3
}

export const newWatchSim = (): WatchSim => ({
  h: 0, p: 0, yawUser: 0, pitchUser: 0, drag: 0,
  restPos: new THREE.Vector3(...REST_POS),
  // turned by YAW about the vertical, and leaned back by TILT (the dial looks up)
  restQuat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -TILT)),
  look: new THREE.Object3D(), fwd: new THREE.Vector3(), target: new THREE.Vector3(),
  q: new THREE.Quaternion(), qYaw: new THREE.Quaternion(), qPitch: new THREE.Quaternion(),
  up: new THREE.Vector3(0, 1, 0), right: new THREE.Vector3(1, 0, 0),
})

export const startDrag = (s: WatchSim) => {
  s.drag = 0
}
/** Dragging on the held watch turns it about its upright axis and tips it a little. */
export function dragBy(s: WatchSim, dx: number, dy: number) {
  s.drag += Math.abs(dx) + Math.abs(dy)
  s.yawUser += dx * 0.011
  s.pitchUser = Math.max(-0.9, Math.min(0.9, s.pitchUser + dy * 0.008))
}

const smooth = (x: number) => x * x * (3 - 2 * x)

/**
 * `root` carries the watch (its position, turn and size), `stand` stands the model up and shifts it so the middle of the exploded watch is
 * what sits at the middle of the view.
 */
export function stepWatch(s: WatchSim, root: THREE.Group, stand: THREE.Group, reg: ComponentRegistry, held: boolean, wantExploded: boolean, camera: THREE.Camera, dt: number) {
  const k = 1 - Math.exp(-dt * 4.5)
  s.h += ((held ? 1 : 0) - s.h) * k
  if (held) {
    camera.getWorldDirection(s.fwd)
    s.target.copy(camera.position).addScaledVector(s.fwd, HELD.distance)
    s.look.position.copy(s.target)
    s.look.lookAt(camera.position.x, s.target.y, camera.position.z)
    // leaned back like on the stand, and square to you while whole; turned to the side as it comes apart (so the stack opens out where it can be seen)
    const e = easeInOutCubic(s.p)
    s.qYaw.setFromAxisAngle(s.up, HELD.yaw3d + (HELD.yawExploded - HELD.yaw3d) * e + s.yawUser)
    s.qPitch.setFromAxisAngle(s.right, HELD.pitch3d + (HELD.pitchExploded - HELD.pitch3d) * e + s.pitchUser)
    s.q.copy(s.look.quaternion).multiply(s.qYaw).multiply(s.qPitch)
  } else {
    s.yawUser = 0
    s.pitchUser = 0
    s.q.copy(s.restQuat)
  }
  root.position.lerp(held ? s.target : s.restPos, k)
  root.quaternion.slerp(s.q, k)
  // assembled it is shown larger; as it comes apart it is brought down in size so the whole stack stays in view
  const heldScale = HELD.scale3d + (HELD.scaleExploded - HELD.scale3d) * easeInOutCubic(s.p)
  root.scale.setScalar(root.scale.x + ((held ? heldScale : MM) - root.scale.x) * k)
  stand.position.z = HELD.lift * smooth(Math.min(1, Math.max(0, s.h)))

  // in the exploded view it comes apart once it has arrived, and closes up faster than it opened (also when it is put back)
  s.p = held && wantExploded && s.h > 0.55 ? Math.min(1, s.p + dt / 2.4) : Math.max(0, s.p - dt / 1.2)
  applyExploded(reg, easeInOutCubic(s.p))
}
