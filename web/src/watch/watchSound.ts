// The Seiko's sounds, made in code like the rest of the room's, and quiet: a soft lift as it leaves the stand, a mechanical sound as the parts
// slide apart and together, and a soft settle as it goes back on the stand.
//
// The one sound for the parts sliding apart and together is a metallic separation: a shimmer of metallic partials that swells and fades with
// the parts' speed (the same cubic ease they move on) and glides up as they separate, down as they gather. Nothing else is layered on it.
import { audio } from '../scene/shared/sound'

const VOLUME = 0.3 // the loudness of everything here, as a share of full scale
const OPEN_SECONDS = 2.4 // how long the parts take to slide apart and together; these match deskCarry.ts
const CLOSE_SECONDS = 1.2

type Bus = { ctx: AudioContext; master: GainNode }
let bus: Bus | null = null

function getBus(): Bus | null {
  const a = audio()
  if (!a) return null
  if (bus && bus.ctx === a) return bus
  const master = a.createGain()
  master.gain.value = VOLUME
  master.connect(a.destination)
  bus = { ctx: a, master }
  return bus
}

const noise = (a: AudioContext, seconds: number) => {
  const len = Math.floor(a.sampleRate * seconds)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/** A small struck-metal note: a sine that rings and dies away. */
function clink(b: Bus, at: number, freq: number, vol: number, len: number) {
  const o = b.ctx.createOscillator()
  o.type = 'sine'
  o.frequency.value = freq
  const g = b.ctx.createGain()
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.0005, at + len)
  o.connect(g).connect(b.master)
  o.start(at)
  o.stop(at + len + 0.02)
}

/** Lifting off the stand: a faint rustle of the cushion and a small clink of steel. */
function playLift(b: Bus) {
  const a = b.ctx
  const t = a.currentTime
  const src = a.createBufferSource()
  src.buffer = noise(a, 0.2)
  const bp = a.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1500
  bp.Q.value = 0.8
  const g = a.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.18, t + 0.04)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
  src.connect(bp).connect(g).connect(b.master)
  src.start(t)
  clink(b, t + 0.03, 2650, 0.2, 0.18)
  clink(b, t + 0.05, 3950, 0.12, 0.14)
}

/** Back on the stand: a soft thump and one small clink. */
function playSettle(b: Bus) {
  const a = b.ctx
  const t = a.currentTime
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(150, t)
  o.frequency.exponentialRampToValueAtTime(65, t + 0.1)
  const g = a.createGain()
  g.gain.setValueAtTime(0.4, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
  o.connect(g).connect(b.master)
  o.start(t)
  o.stop(t + 0.16)
  clink(b, t + 0.01, 3200, 0.16, 0.12)
}


/** How fast the eased position is changing at progress `x` (0 to 1), as a share of its fastest (1, in the middle). */
const speedAt = (x: number) => (x < 0.5 ? 4 * x * x : 4 * (1 - x) * (1 - x))

/**
 * The parts moving from `from` to `to` (0 assembled, 1 apart), `perUnit` seconds for the whole way. Metallic separation, one sound: a shimmer of inharmonic partials gliding up as the parts separate and down as they gather, swelling
 * and fading with their speed.
 */
function playMove(b: Bus, from: number, to: number, perUnit: number) {
  const a = b.ctx
  const t = a.currentTime
  const apart = to > from
  const len = Math.abs(to - from) * perUnit
  if (len < 0.05) return

  // metallic separation, and nothing else: a shimmer of bell-like (inharmonic) partials that swells and fades with the parts' speed and glides up
  // as they separate (down as they gather)
  const N = 48
  const swell = new Float32Array(N)
  for (let i = 0; i < N; i++) swell[i] = speedAt(from + ((to - from) * i) / (N - 1))
  const glide = (hz: number) => {
    const c = new Float32Array(N)
    for (let i = 0; i < N; i++) c[i] = hz * (apart ? 0.9 + 0.22 * (i / (N - 1)) : 1.12 - 0.22 * (i / (N - 1)))
    return c
  }
  const shimmer = a.createGain()
  shimmer.gain.setValueAtTime(0, t)
  shimmer.gain.setValueCurveAtTime(swell, t, len)
  shimmer.connect(b.master)
  ;[1, 1.47, 2.09, 2.76, 3.41].forEach((ratio, k) => {
    const o = a.createOscillator()
    o.type = 'sine'
    o.frequency.setValueCurveAtTime(glide(1050 * ratio), t, len)
    const g = a.createGain()
    g.gain.value = 0.05 / (1 + k * 0.5)
    o.connect(g).connect(shimmer)
    o.start(t)
    o.stop(t + len + 0.02)
  })
}

// ---------------------------------------------------------------- what is happening
const mem = { wasHeld: false, returning: false, dir: 0, prevP: 0 }

/**
 * Called every frame with whether the watch is held, how far it has been lifted (`h`, 0 to 1) and how far apart it is (`p`, 0 to 1, the
 * progress that deskCarry moves; the sounds follow it, so they can never run ahead of the parts).
 */
export function syncWatchSound(held: boolean, h: number, p: number) {
  const b = getBus()
  if (!b) return

  if (held && !mem.wasHeld) {
    playLift(b)
    mem.returning = false
  }
  if (!held && mem.wasHeld) mem.returning = true
  mem.wasHeld = held

  // the parts: a sound starts when they start to move in a direction, and runs as long as they take to get where they are going
  const dir = p > mem.prevP + 1e-5 ? 1 : p < mem.prevP - 1e-5 ? -1 : 0
  if (dir !== 0 && dir !== mem.dir) {
    if (dir > 0) playMove(b, p, 1, OPEN_SECONDS)
    else playMove(b, p, 0, CLOSE_SECONDS)
  }
  mem.dir = dir // standing still resets it, so the next move (even in the same direction) makes its sound
  mem.prevP = p

  if (mem.returning && h < 0.04) {
    mem.returning = false
    playSettle(b)
  }
}

/** Reset it (the scene is going away). */
export function stopWatchSound() {
  mem.wasHeld = false
  mem.returning = false
  mem.dir = 0
  mem.prevP = 0
}
