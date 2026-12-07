// The Tumbler's sounds, made in code: a low idle that climbs as the turbine spins up (with a thin whine on top), the hiss of the
// exhaust, and the hydraulic hiss and clunks of the roof lid. Everything follows the wake-up sequence, so spin-down is heard too.
import { audio, playSwitch } from '../../shared/sound'

export interface Engine {
  /** `spin` 0..1 is how fast the turbine is turning, `fumes` 0..1 how much exhaust is coming out. */
  set: (spin: number, fumes: number) => void
  stop: () => void
}

function noiseBuffer(a: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(a.sampleRate * seconds)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}

function startEngine(a: AudioContext): Engine {
  const master = a.createGain()
  master.gain.value = 0
  master.connect(a.destination)
  const osc = (type: OscillatorType, f: number) => {
    const o = a.createOscillator()
    o.type = type
    o.frequency.value = f
    o.start()
    return o
  }
  // the rumble: three low voices through a soft low-pass, with a slow lope in the level like a big engine on idle
  const o1 = osc('sawtooth', 38)
  const o2 = osc('square', 19)
  const o3 = osc('sawtooth', 57)
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 150
  lp.Q.value = 2.2
  const lope = a.createGain()
  lope.gain.value = 0.62
  const lfo = osc('sine', 6)
  const lfoAmt = a.createGain()
  lfoAmt.gain.value = 0.34
  lfo.connect(lfoAmt).connect(lope.gain)
  const rumble = a.createGain()
  rumble.gain.value = 0.8
  for (const o of [o1, o2, o3]) o.connect(lp)
  lp.connect(lope).connect(rumble).connect(master)
  // the turbine's whine
  const whine = osc('triangle', 300)
  const whineBand = a.createBiquadFilter()
  whineBand.type = 'bandpass'
  whineBand.frequency.value = 900
  whineBand.Q.value = 3
  const whineGain = a.createGain()
  whineGain.gain.value = 0
  whine.connect(whineBand).connect(whineGain).connect(master)
  // the exhaust: a steady rush of air
  const air = a.createBufferSource()
  air.buffer = noiseBuffer(a, 2)
  air.loop = true
  const airBand = a.createBiquadFilter()
  airBand.type = 'bandpass'
  airBand.frequency.value = 1000
  airBand.Q.value = 0.6
  const airGain = a.createGain()
  airGain.gain.value = 0
  air.connect(airBand).connect(airGain).connect(master)
  air.start()

  return {
    set(spin, fumes) {
      const t = a.currentTime
      const c = 0.12
      master.gain.setTargetAtTime(0.04 * Math.min(1, spin * 4), t, 0.2)
      const f = 38 + 26 * spin
      o1.frequency.setTargetAtTime(f, t, c)
      o2.frequency.setTargetAtTime(f / 2, t, c)
      o3.frequency.setTargetAtTime(f * 1.5, t, c)
      lp.frequency.setTargetAtTime(140 + 280 * spin, t, c)
      lfo.frequency.setTargetAtTime(5 + 6 * spin, t, c)
      whine.frequency.setTargetAtTime(280 + 1700 * spin * spin, t, c)
      whineBand.frequency.setTargetAtTime(500 + 1500 * spin, t, c)
      whineGain.gain.setTargetAtTime(0.5 * spin * spin, t, c)
      airBand.frequency.setTargetAtTime(900 + 900 * fumes, t, c)
      airGain.gain.setTargetAtTime(0.8 * fumes, t, 0.25)
    },
    stop() {
      const t = a.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(0, t + 0.5)
      setTimeout(() => {
        for (const n of [o1, o2, o3, lfo, whine, air]) n.stop()
        master.disconnect()
      }, 700)
    },
  }
}

/** The pneumatic hiss of the lid moving, with a faint servo whine under it. */
function playHiss(seconds: number, opening: boolean) {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const src = a.createBufferSource()
  src.buffer = noiseBuffer(a, seconds + 0.2)
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.9
  band.frequency.setValueAtTime(opening ? 2400 : 3200, t)
  band.frequency.linearRampToValueAtTime(opening ? 3400 : 1800, t + seconds)
  const g = a.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.018, t + 0.12)
  g.gain.setValueAtTime(0.016, t + seconds * 0.7)
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)
  const servo = a.createOscillator()
  servo.type = 'sawtooth'
  servo.frequency.setValueAtTime(opening ? 180 : 320, t)
  servo.frequency.linearRampToValueAtTime(opening ? 320 : 180, t + seconds)
  const sg = a.createGain()
  sg.gain.setValueAtTime(0, t)
  sg.gain.linearRampToValueAtTime(0.005, t + 0.15)
  sg.gain.exponentialRampToValueAtTime(0.0005, t + seconds)
  const sl = a.createBiquadFilter()
  sl.type = 'lowpass'
  sl.frequency.value = 900
  servo.connect(sl).connect(sg).connect(a.destination)
  servo.start(t)
  servo.stop(t + seconds + 0.05)
}

/** A latch letting go, or the lid meeting its stop: a short low thump with a metallic tick on top. */
function playClunk(strength: number) {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(190, t)
  o.frequency.exponentialRampToValueAtTime(55, t + 0.14)
  const g = a.createGain()
  g.gain.setValueAtTime(0.05 * strength, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + 0.22)
  const tick = a.createBufferSource()
  tick.buffer = noiseBuffer(a, 0.06)
  const hp = a.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 2500
  const tg = a.createGain()
  tg.gain.setValueAtTime(0.028 * strength, t)
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
  tick.connect(hp).connect(tg).connect(a.destination)
  tick.start(t)
}

export interface Sfx {
  engine: Engine | null
  lights: number
  hatch: number
}
export const newSfx = (): Sfx => ({ engine: null, lights: 0, hatch: 0 })

/** Keep the sounds in step with the sequence (a plain function: it runs every frame and updates `s`). */
export function syncSound(s: Sfx, on: boolean, p: number, lights: number, hatch: number, spin: number, fumes: number) {
  if (on && !s.engine) {
    const a = audio()
    if (a) s.engine = startEngine(a)
  }
  if (s.engine) {
    s.engine.set(spin, fumes)
    if (!on && p <= 0) {
      s.engine.stop()
      s.engine = null
    }
  }
  if (s.lights < 0.02 && lights >= 0.02) playSwitch(true)
  else if (s.lights >= 0.02 && lights < 0.02) playSwitch(false)
  // the lid: the latch lets go and the hiss starts as it leaves its seat, and it thumps home at the end of its travel
  if (s.hatch < 0.02 && hatch >= 0.02) {
    playClunk(0.8)
    playHiss(1.5, true)
  } else if (s.hatch < 0.98 && hatch >= 0.98) playClunk(1)
  else if (s.hatch >= 0.98 && hatch < 0.98) {
    playClunk(0.5)
    playHiss(1.2, false)
  } else if (s.hatch >= 0.02 && hatch < 0.02) playClunk(1)
  s.lights = lights
  s.hatch = hatch
}

export function stopSound(s: Sfx) {
  s.engine?.stop()
  s.engine = null
}
