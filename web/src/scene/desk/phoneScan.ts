// The phone's fingerprint sensor: drawn near the bottom of its screen, and the little scene played when you click the phone.
// It is lifted off its stand to the middle of the view, the sensor scans, and the phone refuses.
import * as THREE from 'three'
import { playDenied } from '../shared/sound'
import { phoneSays } from '../phoneSays'

export const SCREEN_W = 264
export const SCREEN_H = 568
export const SENSOR = { x: SCREEN_W / 2, y: SCREEN_H - 112, r: 30 } // where the sensor is on the screen, in pixels

const HELD_DISTANCE = 3.0
const HELD_SCALE = 1.7
const ARRIVE = 0.8 // seconds for the phone to reach the middle of the view before it scans
const SCAN = 1.8 // how long the scan takes
const REFUSE = ARRIVE + SCAN // when it says no
const ANSWER = 'Nice try, buddy! But this phone is loyal to me. 😎'

export type Mode = 'idle' | 'scan' | 'denied'
export interface PhoneSim {
  mode: Mode
  t0: number
  scan: number // 0..1
  denied: number // 0..1
  shake: number // radians, in the screen's plane
  e: number // seconds since the click
  drawn: string // what the screen currently shows, so it is only repainted when it changes
  restPos: THREE.Vector3
  restQuat: THREE.Quaternion
  inv: THREE.Matrix4
  m: THREE.Matrix4
  pos: THREE.Vector3
  quat: THREE.Quaternion
  scl: THREE.Vector3
  fwd: THREE.Vector3
  cx: THREE.Vector3
  cy: THREE.Vector3
  cz: THREE.Vector3
  qa: THREE.Quaternion
  qb: THREE.Quaternion
  eu: THREE.Euler
  lp: THREE.Vector3
  lq: THREE.Quaternion
  ls: THREE.Vector3
}
export const newPhoneSim = (restPos: THREE.Vector3): PhoneSim => ({
  mode: 'idle', t0: 0, scan: 0, denied: 0, shake: 0, e: 0, drawn: '',
  restPos: restPos.clone(), restQuat: new THREE.Quaternion(),
  inv: new THREE.Matrix4(), m: new THREE.Matrix4(), pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scl: new THREE.Vector3(),
  fwd: new THREE.Vector3(), cx: new THREE.Vector3(), cy: new THREE.Vector3(), cz: new THREE.Vector3(),
  qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), eu: new THREE.Euler(), lp: new THREE.Vector3(), lq: new THREE.Quaternion(), ls: new THREE.Vector3(),
})

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const startScan = (s: PhoneSim, now: number) => {
  s.mode = 'scan'
  s.t0 = now
}

/**
 * Carry the phone body between its stand and the middle of the view, and run the scan: the phone is turned to face you (screen
 * toward the camera, top up), and shakes its head a little when it refuses. A plain function: it runs every frame.
 */
export function stepPhone(s: PhoneSim, body: THREE.Group, lean: THREE.Group, held: boolean, cam: THREE.Camera, now: number, dt: number) {
  if (held && s.mode === 'idle') startScan(s, now)
  if (!held && s.mode !== 'idle') {
    s.mode = 'idle'
    phoneSays.set('') // put back: the answer goes away
  }
  s.e = s.mode === 'idle' ? 0 : now - s.t0
  s.scan = s.mode === 'idle' ? 0 : clamp01((s.e - ARRIVE) / SCAN)
  if (s.mode === 'scan' && s.e >= REFUSE) {
    s.mode = 'denied'
    playDenied()
    phoneSays.set(ANSWER)
  }
  const since = s.e - REFUSE
  s.denied = s.mode === 'denied' ? clamp01(since / 0.35) : 0
  s.shake = s.mode === 'denied' && since < 0.8 ? Math.sin(since * 46) * Math.exp(-since * 4.5) * 0.13 : 0

  // where the phone should be, in the stand's own frame
  const k = 1 - Math.exp(-dt * 5)
  if (held) {
    cam.getWorldDirection(s.fwd)
    s.pos.copy(cam.position).addScaledVector(s.fwd, HELD_DISTANCE)
    s.pos.y -= 0.05
    s.cx.set(1, 0, 0).applyQuaternion(cam.quaternion)
    s.cy.set(0, 1, 0).applyQuaternion(cam.quaternion)
    s.cz.set(0, 0, 1).applyQuaternion(cam.quaternion)
    // the phone's x is the camera's right, its screen normal (y) points back at the camera, its length (z) runs down the view
    s.m.makeBasis(s.cx, s.cz, s.cy.negate())
    s.quat.setFromRotationMatrix(s.m)
    s.qa.setFromEuler(s.eu.set(0, s.shake, 0)) // straight on, facing you; only the head-shake (in the screen's plane) moves it
    s.quat.multiply(s.qa)
    s.scl.setScalar(HELD_SCALE)
    s.m.compose(s.pos, s.quat, s.scl)
    lean.updateWorldMatrix(true, false)
    s.inv.copy(lean.matrixWorld).invert()
    s.m.premultiply(s.inv)
    s.m.decompose(s.lp, s.lq, s.ls)
  } else {
    s.lp.copy(s.restPos)
    s.lq.copy(s.restQuat)
    s.ls.set(1, 1, 1)
  }
  body.position.lerp(s.lp, k)
  body.quaternion.slerp(s.lq, k)
  body.scale.lerp(s.ls, k)
}

// ------------------------------------------------------------------ painting

/** A fingerprint: nested open arcs, as on the sensors of phones. */
function fingerprint(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  const arcs: [number, number, number][] = [[0.16, 0, 6.28], [0.3, 3.5, 8.6], [0.44, 3.9, 9.0], [0.58, 3.3, 8.3], [0.72, 3.7, 8.8], [0.86, 3.4, 8.2], [1.0, 3.9, 8.0]]
  for (const [rad, a0, a1] of arcs) {
    ctx.beginPath()
    ctx.arc(cx, cy + (rad > 0.5 ? 1.5 : 0), r * rad, a0, a1)
    ctx.stroke()
  }
  ctx.beginPath() // the ridges breaking up at the sides
  ctx.arc(cx, cy, r * 0.58, 0.6, 1.2)
  ctx.arc(cx, cy, r * 0.86, 2.1, 2.5)
  ctx.stroke()
  ctx.restore()
}

/** What is drawn on top of the wallpaper: the sensor, and while the phone is held, the scan or the refusal. */
export function paintSensor(ctx: CanvasRenderingContext2D, s: PhoneSim) {
  const { x, y, r } = SENSOR
  const scanning = s.mode === 'scan'
  const denied = s.mode === 'denied'
  // the sensor's disc: a faint glass circle on the wallpaper
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.beginPath()
  ctx.arc(x, y, r + 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  if (scanning && s.scan > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(s.e * 9)
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r + 26)
    glow.addColorStop(0, `rgba(90,220,255,${0.25 + 0.2 * pulse})`)
    glow.addColorStop(1, 'rgba(90,220,255,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(x, y, r + 26, 0, Math.PI * 2)
    ctx.fill()
    fingerprint(ctx, x, y, r, '#8fe8ff', 0.95)
    // the beam sweeping up and down over the print, clipped to the disc
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r + 4, 0, Math.PI * 2)
    ctx.clip()
    const tri = Math.abs(((s.scan * 3) % 2) - 1) // 0..1..0..1.. three sweeps
    const ly = y - r - 4 + tri * (2 * r + 8)
    const beam = ctx.createLinearGradient(0, ly - 8, 0, ly + 8)
    beam.addColorStop(0, 'rgba(120,235,255,0)')
    beam.addColorStop(0.5, 'rgba(200,250,255,0.95)')
    beam.addColorStop(1, 'rgba(120,235,255,0)')
    ctx.fillStyle = beam
    ctx.fillRect(x - r - 6, ly - 8, 2 * r + 12, 16)
    ctx.restore()
    // the progress ring
    ctx.save()
    ctx.strokeStyle = '#8fe8ff'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(x, y, r + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.scan)
    ctx.stroke()
    ctx.restore()
  } else if (denied) {
    const flash = 1 - clamp01((s.e - REFUSE) / 1.2)
    ctx.save()
    ctx.fillStyle = `rgba(255,70,70,${0.2 * flash})`
    ctx.beginPath()
    ctx.arc(x, y, r + 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    fingerprint(ctx, x, y, r, '#ff6b6b', 0.95)
    ctx.save()
    ctx.strokeStyle = '#ff6b6b'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y, r + 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  } else {
    fingerprint(ctx, x, y, r, '#ffffff', 0.78)
  }
}

/** A key for what the screen should show now: it is only repainted when this changes. */
export const screenKey = (s: PhoneSim) => `${s.mode}|${Math.round(s.scan * 90)}|${Math.round(s.denied * 20)}|${s.mode === 'scan' ? Math.round(s.e * 18) : s.mode === 'denied' ? Math.min(60, Math.round((s.e - REFUSE) * 12)) : 0}`
