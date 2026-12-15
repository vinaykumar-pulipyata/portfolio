// Small sounds made in code, so nothing is downloaded. Audio only starts after a click (browsers require it).
let ctx: AudioContext | null = null

export function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/**
 * A light switch: a short, dry click (a burst of filtered noise) with a soft low thump under it.
 * Switching on is a touch higher and brighter than switching off.
 */
export function playSwitch(on: boolean) {
  const a = audio()
  if (!a) return
  const t = a.currentTime

  const noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.03), a.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3)
  const src = a.createBufferSource()
  src.buffer = noise
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = on ? 3600 : 2600
  band.Q.value = 1.4
  const clickGain = a.createGain()
  clickGain.gain.setValueAtTime(0.5, t)
  clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
  src.connect(band).connect(clickGain).connect(a.destination)
  src.start(t)

  const osc = a.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(on ? 210 : 150, t)
  osc.frequency.exponentialRampToValueAtTime(on ? 100 : 70, t + 0.06)
  const thump = a.createGain()
  thump.gain.setValueAtTime(0.22, t)
  thump.gain.exponentialRampToValueAtTime(0.001, t + 0.08)
  osc.connect(thump).connect(a.destination)
  osc.start(t)
  osc.stop(t + 0.1)
}

/** One tick of a clock: a tiny dry knock. `high` and `low` alternate, tick and tock. */
function playTick(a: AudioContext, high: boolean) {
  const t = a.currentTime
  const noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.015), a.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 4)
  const src = a.createBufferSource()
  src.buffer = noise
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = high ? 4300 : 3300
  band.Q.value = 2
  const g = a.createGain()
  g.gain.setValueAtTime(0.55, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.03)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)

  // a short wooden body under the click
  const osc = a.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(high ? 1250 : 980, t)
  osc.frequency.exponentialRampToValueAtTime(high ? 700 : 560, t + 0.025)
  const body = a.createGain()
  body.gain.setValueAtTime(0.14, t)
  body.gain.exponentialRampToValueAtTime(0.001, t + 0.035)
  osc.connect(body).connect(a.destination)
  osc.start(t)
  osc.stop(t + 0.05)
}

/**
 * A clock ticking once a second, in step with the seconds (and so with the flaps turning over):
 * one tick straight away to answer the click, then tick, tock, tick, tock on every new second.
 * Returns a function that stops it.
 */
export function startTicking(): () => void {
  const a = audio()
  if (!a) return () => {}
  let n = 0
  const tick = () => playTick(a, n++ % 2 === 0)
  tick()
  let interval: ReturnType<typeof setInterval> | undefined
  const first = setTimeout(() => {
    tick()
    interval = setInterval(tick, 1000)
  }, 1000 - (Date.now() % 1000))
  return () => {
    clearTimeout(first)
    clearInterval(interval)
  }
}

/**
 * The lid of a small earbuds case: a soft plastic snap. Opening is a click with a short rattle of the
 * hinge; closing is a deeper, firmer "tock".
 */
export function playCase(open: boolean) {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const len = Math.floor(a.sampleRate * 0.05)
  const noise = a.createBuffer(1, len, a.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, open ? 2.2 : 3.2)
  const src = a.createBufferSource()
  src.buffer = noise
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = open ? 2300 : 1500
  band.Q.value = 1.1
  const g = a.createGain()
  g.gain.setValueAtTime(open ? 0.45 : 0.55, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)

  const osc = a.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(open ? 520 : 300, t)
  osc.frequency.exponentialRampToValueAtTime(open ? 260 : 130, t + 0.07)
  const body = a.createGain()
  body.gain.setValueAtTime(0.2, t)
  body.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  osc.connect(body).connect(a.destination)
  osc.start(t)
  osc.stop(t + 0.11)
}

// ---- music: a short lo-fi loop played by the earbuds, made in code ----

const BPM = 72
const BEAT = 60 / BPM
// four chords, a bar each: A minor 9, F major 7, C major 9, G 6/9 (note frequencies in Hz)
const CHORDS: { bass: number; notes: number[] }[] = [
  { bass: 55, notes: [220, 329.63, 392, 493.88, 523.25] },
  { bass: 43.65, notes: [174.61, 261.63, 329.63, 440] },
  { bass: 65.41, notes: [261.63, 392, 493.88, 587.33] },
  { bass: 49, notes: [196, 293.66, 493.88, 659.25] },
]

/** A soft electric-piano note: two slightly detuned partials with a quick bloom and a long, gentle fade. */
function tine(a: AudioContext, dest: AudioNode, freq: number, t: number, len: number, vol: number) {
  const g = a.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.18)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  g.connect(dest)
  for (const [mult, type, amp] of [[1, 'sine', 1], [2.003, 'sine', 0.28], [4.01, 'triangle', 0.06]] as const) {
    const o = a.createOscillator()
    o.type = type
    o.frequency.value = freq * mult
    const og = a.createGain()
    og.gain.value = amp
    o.connect(og).connect(g)
    o.start(t)
    o.stop(t + len + 0.05)
  }
}

/** A warm pad: a held chord of detuned triangles that swells in and fades out. */
function pad(a: AudioContext, dest: AudioNode, notes: number[], t: number, len: number, vol: number) {
  for (const f of notes) {
    for (const detune of [-5, 5]) {
      const o = a.createOscillator()
      o.type = 'triangle'
      o.frequency.value = f
      o.detune.value = detune
      const g = a.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(vol, t + 0.6)
      g.gain.setValueAtTime(vol, t + len - 0.9)
      g.gain.linearRampToValueAtTime(0, t + len + 0.3)
      o.connect(g).connect(dest)
      o.start(t)
      o.stop(t + len + 0.35)
    }
  }
}

function kick(a: AudioContext, dest: AudioNode, t: number) {
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(110, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14)
  const g = a.createGain()
  g.gain.setValueAtTime(0.5, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
  o.connect(g).connect(dest)
  o.start(t)
  o.stop(t + 0.3)
}

function hat(a: AudioContext, dest: AudioNode, t: number, vol: number) {
  const len = Math.floor(a.sampleRate * 0.04)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  const s = a.createBufferSource()
  s.buffer = buf
  const hp = a.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 6500
  const g = a.createGain()
  g.gain.value = vol
  s.connect(hp).connect(g).connect(dest)
  s.start(t)
}

/**
 * A calm lo-fi loop: slow chords on an electric piano over a warm pad, a quiet pulse and a soft hat. It fades in,
 * runs until stopped, and fades out. Returns the function that stops it.
 */
export function startMusic(): () => void {
  const a = audio()
  if (!a) return () => {}
  const master = a.createGain()
  master.gain.setValueAtTime(0, a.currentTime)
  master.gain.linearRampToValueAtTime(0.3, a.currentTime + 1.4)
  const tone = a.createBiquadFilter() // warm, a little muffled: the lo-fi colour
  tone.type = 'lowpass'
  tone.frequency.value = 2400
  tone.Q.value = 0.5
  tone.connect(master).connect(a.destination)

  let bar = 0
  let nextBar = a.currentTime + 0.15
  const scheduleBar = (t: number, i: number) => {
    const chord = CHORDS[i % CHORDS.length]
    const barLen = BEAT * 4
    pad(a, tone, chord.notes, t, barLen, 0.018)
    tine(a, tone, chord.bass, t, barLen * 0.9, 0.26) // the bass
    // a gentle eighth-note pattern over the chord's notes, a few steps left out so it breathes
    const pattern = [0, 2, 1, 3, 2, 4, 1, 2]
    for (let s = 0; s < 8; s++) {
      if ((i + s) % 5 === 3) continue
      const f = chord.notes[pattern[s] % chord.notes.length] * 2
      tine(a, tone, f, t + s * (BEAT / 2) + (s % 2 ? 0.012 : 0), 1.6, 0.075)
    }
    kick(a, tone, t)
    kick(a, tone, t + BEAT * 2.5)
    for (let b = 0; b < 4; b++) hat(a, tone, t + b * BEAT + BEAT / 2, 0.05)
  }

  // schedule a little ahead of the audio clock, so the loop never stutters
  const timer = setInterval(() => {
    while (nextBar < a.currentTime + 1.2) {
      scheduleBar(nextBar, bar++)
      nextBar += BEAT * 4
    }
  }, 250)

  return () => {
    clearInterval(timer)
    const t = a.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(master.gain.value, t)
    master.gain.linearRampToValueAtTime(0, t + 0.45) // fade out, then everything still scheduled is silent
    setTimeout(() => master.disconnect(), 800)
  }
}

// ---- the night outside the window: crickets, a little moving air, and now and then a firefly's glint ----

interface Ambience {
  setLevel: (v: number) => void
  stop: () => void
}

function startNightAmbience(a: AudioContext): Ambience {
  const master = a.createGain()
  master.gain.value = 0
  master.connect(a.destination)

  // moving air: filtered noise, drifting slowly up and down
  const len = a.sampleRate * 3
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const air = a.createBufferSource()
  air.buffer = buf
  air.loop = true
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420
  const airGain = a.createGain()
  airGain.gain.value = 0.05
  const lfo = a.createOscillator()
  lfo.frequency.value = 0.07
  const lfoGain = a.createGain()
  lfoGain.gain.value = 0.03
  lfo.connect(lfoGain).connect(airGain.gain)
  air.connect(lp).connect(airGain).connect(master)
  air.start()
  lfo.start()

  // crickets: three voices, each a quick trill of pulses on a high note, at their own pace
  const voices = [
    { f: 4300, next: 0, gap: 1.1 },
    { f: 4750, next: 0.4, gap: 0.85 },
    { f: 5250, next: 0.7, gap: 1.4 },
  ]
  let nextGlint = a.currentTime + 1.5
  const chirp = (f: number, t: number) => {
    for (let i = 0; i < 3; i++) {
      const o = a.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = a.createGain()
      const s = t + i * 0.06
      g.gain.setValueAtTime(0, s)
      g.gain.linearRampToValueAtTime(0.045, s + 0.014)
      g.gain.linearRampToValueAtTime(0, s + 0.042)
      o.connect(g).connect(master)
      o.start(s)
      o.stop(s + 0.05)
    }
  }
  const glint = (t: number) => {
    const o = a.createOscillator()
    o.type = 'sine'
    const f = 1700 + Math.random() * 1500
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.9)
    const g = a.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.014, t + 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + 1.7)
  }
  const timer = setInterval(() => {
    const now = a.currentTime
    for (const v of voices) {
      if (v.next < now) v.next = now
      while (v.next < now + 1.2) {
        chirp(v.f * (1 + (Math.random() - 0.5) * 0.02), v.next)
        v.next += v.gap * (0.7 + Math.random() * 0.8)
      }
    }
    while (nextGlint < now + 1.2) {
      glint(nextGlint)
      nextGlint += 4 + Math.random() * 6
    }
  }, 300)

  return {
    setLevel: (v) => master.gain.setTargetAtTime(0.9 * v * v, a.currentTime, 0.7), // quadratic: the curtains' last bit of opening is quiet
    stop: () => {
      clearInterval(timer)
      master.gain.setTargetAtTime(0, a.currentTime, 0.1)
      setTimeout(() => {
        air.stop()
        lfo.stop()
        master.disconnect()
      }, 600)
    },
  }
}

/** Morning outside the window: sparrows chattering in the trees, a little air under them. Chirps are short and a bit nasal, in small phrases. */
function startMorningAmbience(a: AudioContext): Ambience {
  const master = a.createGain()
  master.gain.value = 0
  master.connect(a.destination)

  // a light breeze
  const len = a.sampleRate * 3
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const air = a.createBufferSource()
  air.buffer = buf
  air.loop = true
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 600
  const airGain = a.createGain()
  airGain.gain.value = 0.03
  air.connect(lp).connect(airGain).connect(master)
  air.start()

  // one chirp: a quick glide on a high note with a harsh overtone, shaped like a "cheep"
  const chirp = (t: number, base: number, vol: number) => {
    const f0 = base * (0.9 + Math.random() * 0.25)
    const f1 = f0 * (0.78 + Math.random() * 0.5)
    const dur = 0.06 + Math.random() * 0.06
    const body = a.createBiquadFilter()
    body.type = 'bandpass'
    body.frequency.value = 3600
    body.Q.value = 1.6
    const g = a.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    body.connect(g).connect(master)
    for (const [mult, amp] of [[1, 1], [2, 0.3]] as const) {
      const o = a.createOscillator()
      o.type = mult === 1 ? 'sine' : 'sawtooth'
      o.frequency.setValueAtTime(f0 * mult, t)
      o.frequency.linearRampToValueAtTime(f1 * mult, t + dur)
      const og = a.createGain()
      og.gain.value = amp
      o.connect(og).connect(body)
      o.start(t)
      o.stop(t + dur + 0.02)
    }
  }
  // three sparrows, each calling in short phrases of two to five chirps, with quiet gaps between
  const birds = [
    { base: 3100, next: 0.3, vol: 0.09 },
    { base: 3600, next: 1.3, vol: 0.07 },
    { base: 4200, next: 2.4, vol: 0.05 }, // the far one, quieter and higher
  ]
  const timer = setInterval(() => {
    const now = a.currentTime
    for (const b of birds) {
      if (b.next < now) b.next = now
      while (b.next < now + 1.2) {
        const n = 2 + Math.floor(Math.random() * 4)
        let t = b.next
        for (let i = 0; i < n; i++) {
          chirp(t, b.base, b.vol)
          t += 0.14 + Math.random() * 0.1
        }
        b.next = t + 1.6 + Math.random() * 3.2
      }
    }
  }, 300)

  return {
    setLevel: (v) => master.gain.setTargetAtTime(0.9 * v * v, a.currentTime, 0.7),
    stop: () => {
      clearInterval(timer)
      master.gain.setTargetAtTime(0, a.currentTime, 0.1)
      setTimeout(() => {
        air.stop()
        master.disconnect()
      }, 600)
    },
  }
}

export type AmbienceKind = 'night' | 'morning'
let ambience: { kind: AmbienceKind; amb: Ambience } | null = null

/**
 * Keep the sounds outside the window in step with the scene: crickets and fireflies at night, sparrows in the morning;
 * nothing the rest of the day (`kind` null). They fade as the curtains close and stop when they are shut. `level` is how
 * loud (0 to 1). Called every so often; it only starts once the browser lets audio play (after the visitor's first click).
 */
export function syncAmbience(kind: AmbienceKind | null, level: number) {
  if (ambience && ambience.kind !== kind) {
    ambience.amb.stop() // the time of day has changed: the night gives way to the morning
    ambience = null
  }
  if (kind && !ambience) {
    const a = audio()
    if (!a || a.state !== 'running') return
    ambience = { kind, amb: kind === 'night' ? startNightAmbience(a) : startMorningAmbience(a) }
  }
  if (!ambience) return
  ambience.amb.setLevel(level)
  if (level < 0.02) {
    ambience.amb.stop()
    ambience = null
  }
}

/** A sip of coffee: a soft slurp (filtered noise sweeping up) and then a low swallow. */
export function playSip() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const len = Math.floor(a.sampleRate * 0.55)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI)
  const src = a.createBufferSource()
  src.buffer = buf
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 3
  band.frequency.setValueAtTime(900, t)
  band.frequency.exponentialRampToValueAtTime(2600, t + 0.5)
  const g = a.createGain()
  g.gain.setValueAtTime(0.0, t)
  g.gain.linearRampToValueAtTime(0.16, t + 0.15)
  g.gain.linearRampToValueAtTime(0, t + 0.55)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)
  // the swallow, a moment later
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(190, t + 0.75)
  o.frequency.exponentialRampToValueAtTime(75, t + 0.95)
  const og = a.createGain()
  og.gain.setValueAtTime(0, t + 0.75)
  og.gain.linearRampToValueAtTime(0.2, t + 0.79)
  og.gain.exponentialRampToValueAtTime(0.001, t + 1.0)
  o.connect(og).connect(a.destination)
  o.start(t + 0.75)
  o.stop(t + 1.05)
}

/** Peeling a sticky note off the wall: a short, dry rip of paper with a tiny tack at the end. */
export function playPeel() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const len = Math.floor(a.sampleRate * 0.28)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i * 0.9)) * Math.pow(1 - i / len, 1.2) // a rough, ragged noise
  const src = a.createBufferSource()
  src.buffer = buf
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.9
  band.frequency.setValueAtTime(2200, t)
  band.frequency.exponentialRampToValueAtTime(5200, t + 0.26) // the pitch of the tear rises as it comes away
  const g = a.createGain()
  g.gain.setValueAtTime(0.0, t)
  g.gain.linearRampToValueAtTime(0.32, t + 0.03)
  g.gain.linearRampToValueAtTime(0, t + 0.28)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)
  // the last bit of glue letting go
  const o = a.createOscillator()
  o.type = 'triangle'
  o.frequency.setValueAtTime(900, t + 0.24)
  o.frequency.exponentialRampToValueAtTime(500, t + 0.28)
  const og = a.createGain()
  og.gain.setValueAtTime(0, t + 0.24)
  og.gain.linearRampToValueAtTime(0.1, t + 0.25)
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.31)
  o.connect(og).connect(a.destination)
  o.start(t + 0.24)
  o.stop(t + 0.33)
}

/** One squeeze of a plant sprayer: a click of the trigger, then a soft, airy hiss of fine water. */
export function playSpray() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const click = a.createOscillator()
  click.type = 'square'
  click.frequency.setValueAtTime(1800, t)
  click.frequency.exponentialRampToValueAtTime(700, t + 0.025)
  const cg = a.createGain()
  cg.gain.setValueAtTime(0.06, t)
  cg.gain.exponentialRampToValueAtTime(0.001, t + 0.03)
  click.connect(cg).connect(a.destination)
  click.start(t)
  click.stop(t + 0.04)

  const len = Math.floor(a.sampleRate * 0.5)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const src = a.createBufferSource()
  src.buffer = buf
  const hp = a.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 3200
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.setValueAtTime(7500, t + 0.03)
  band.frequency.exponentialRampToValueAtTime(5200, t + 0.45)
  band.Q.value = 0.7
  const g = a.createGain()
  g.gain.setValueAtTime(0, t + 0.03)
  g.gain.linearRampToValueAtTime(0.2, t + 0.07)
  g.gain.setValueAtTime(0.18, t + 0.2)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.48)
  src.connect(hp).connect(band).connect(g).connect(a.destination)
  src.start(t + 0.03)
}

/** A sticky note pressed back onto the wall: a soft pat. */
export function playStick() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const o = a.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(260, t)
  o.frequency.exponentialRampToValueAtTime(120, t + 0.06)
  const g = a.createGain()
  g.gain.setValueAtTime(0.14, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + 0.1)
}

/** A question block being bumped: a short, solid "thunk" of a block hit from below. */
export function playBump() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const o = a.createOscillator()
  o.type = 'square'
  o.frequency.setValueAtTime(190, t)
  o.frequency.exponentialRampToValueAtTime(70, t + 0.1)
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 600
  const g = a.createGain()
  g.gain.setValueAtTime(0.16, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
  o.connect(lp).connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + 0.16)
}

/** A coin: two bright square-wave notes, the second held and fading (B5, then E6). */
export function playCoin() {
  const a = audio()
  if (!a) return
  const t = a.currentTime + 0.06 // a beat after the bump
  const note = (f: number, start: number, len: number, vol: number) => {
    const o = a.createOscillator()
    o.type = 'square'
    o.frequency.value = f
    const g = a.createGain()
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(vol, start + 0.004)
    g.gain.setValueAtTime(vol, start + len * 0.5)
    g.gain.exponentialRampToValueAtTime(0.001, start + len)
    o.connect(g).connect(a.destination)
    o.start(start)
    o.stop(start + len + 0.02)
  }
  note(987.77, t, 0.08, 0.07)
  note(1318.51, t + 0.08, 0.4, 0.07)
}

/** A swell of water in a glass case: a low, soft rush that rises and falls, with a little gurgle in it. */
export function playSwell() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const len = Math.floor(a.sampleRate * 1.6)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const src = a.createBufferSource()
  src.buffer = buf
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(300, t)
  lp.frequency.exponentialRampToValueAtTime(1500, t + 0.6)
  lp.frequency.exponentialRampToValueAtTime(260, t + 1.6)
  lp.Q.value = 1.4
  const g = a.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.2, t + 0.5)
  g.gain.linearRampToValueAtTime(0, t + 1.6)
  src.connect(lp).connect(g).connect(a.destination)
  src.start(t)
  for (const [f, at] of [[420, 0.25], [520, 0.55], [380, 0.85]] as const) {
    const o = a.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(f, t + at)
    o.frequency.exponentialRampToValueAtTime(f * 1.8, t + at + 0.09)
    const og = a.createGain()
    og.gain.setValueAtTime(0, t + at)
    og.gain.linearRampToValueAtTime(0.05, t + at + 0.02)
    og.gain.exponentialRampToValueAtTime(0.0005, t + at + 0.12)
    o.connect(og).connect(a.destination)
    o.start(t + at)
    o.stop(t + at + 0.14)
  }
}

/**
 * The sea, as a loop: a deep wash of surf that swells and drains every few seconds, with a thin hiss of foam on top.
 * Returns a function that fades it out.
 */
export function startOcean(): () => void {
  const a = audio()
  if (!a) return () => {}
  const len = Math.floor(a.sampleRate * 6)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0
  let b1 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.997 * b0 + w * 0.05 // brown-ish noise: the low rumble
    b1 = 0.9 * b1 + w * 0.1
    d[i] = b0 * 3 + b1 * 0.6
  }
  const fade = Math.floor(a.sampleRate * 0.4) // cross-fade the ends so the loop has no seam
  for (let i = 0; i < fade; i++) {
    const k = i / fade
    d[i] = d[i] * k + d[len - fade + i] * (1 - k)
  }
  const master = a.createGain()
  master.gain.setValueAtTime(0, a.currentTime)
  master.gain.linearRampToValueAtTime(0.025, a.currentTime + 1.2)
  master.connect(a.destination)

  const layer = (freq: number, q: number, level: number, rate: number, depth: number, offset: number) => {
    const src = a.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.loopEnd = (len - fade) / a.sampleRate
    src.playbackRate.value = 1
    const lp = a.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = freq
    lp.Q.value = q
    const g = a.createGain()
    g.gain.value = level
    // a slow swell: the wave builds, breaks and drains
    const lfo = a.createOscillator()
    lfo.frequency.value = rate
    const amt = a.createGain()
    amt.gain.value = level * depth
    lfo.connect(amt).connect(g.gain)
    const lfoF = a.createGain() // the surf also brightens as it breaks
    lfoF.gain.value = freq * 0.5
    lfo.connect(lfoF).connect(lp.frequency)
    src.connect(lp).connect(g).connect(master)
    src.start(a.currentTime, offset)
    lfo.start()
    return [src, lfo] as const
  }
  const nodes = [...layer(600, 0.7, 0.55, 0.13, 0.9, 0), ...layer(1400, 0.4, 0.07, 0.17, 1.0, 2.1), ...layer(380, 0.6, 0.5, 0.09, 0.8, 3.7)]

  return () => {
    const t = a.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(master.gain.value, t)
    master.gain.linearRampToValueAtTime(0, t + 0.8)
    setTimeout(() => {
      nodes.forEach((n) => n.stop())
      master.disconnect()
    }, 1000)
  }
}

/** Access refused: two short low buzzes. */
export function playDenied() {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  for (const at of [0, 0.2]) {
    const o = a.createOscillator()
    o.type = 'square'
    o.frequency.setValueAtTime(165, t + at)
    o.frequency.exponentialRampToValueAtTime(120, t + at + 0.14)
    const lp = a.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 700
    const g = a.createGain()
    g.gain.setValueAtTime(0.05, t + at)
    g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.15)
    o.connect(lp).connect(g).connect(a.destination)
    o.start(t + at)
    o.stop(t + at + 0.17)
  }
}

/**
 * A mouse button, mechanical: the "click" of a microswitch. Going down is a sharp tick, the snap of the leaf spring, over a short
 * metallic ring and a small plastic thump from the shell; coming up is a lighter, higher second snap of the spring returning.
 */
export function playMouseClick(down: boolean) {
  const a = audio()
  if (!a) return
  const t = a.currentTime
  const level = (down ? 1 : 0.55) * 0.2 // every part of the click is scaled by this: 20% of its original level (it was 0.5, then 0.45)
  const snap = (at: number, freq: number, vol: number) => {
    // the spring's snap: a few milliseconds of high-passed noise
    const len = Math.floor(a.sampleRate * 0.012)
    const buf = a.createBuffer(1, len, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2)
    const src = a.createBufferSource()
    src.buffer = buf
    const hp = a.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = freq
    const g = a.createGain()
    g.gain.setValueAtTime(vol * level, t + at)
    g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.012)
    src.connect(hp).connect(g).connect(a.destination)
    src.start(t + at)
  }
  snap(0, down ? 3000 : 4200, 0.2)
  // the ring of the metal contact: two quick, high, short sines
  for (const [f, v] of down ? [[3900, 0.05], [5600, 0.03]] : [[4800, 0.03], [6700, 0.02]]) {
    const o = a.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    const g = a.createGain()
    g.gain.setValueAtTime(v * level, t)
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.022)
    o.connect(g).connect(a.destination)
    o.start(t)
    o.stop(t + 0.025)
  }
  // the shell: a little plastic knock under the snap (heard on the press more than on the release)
  const knock = a.createOscillator()
  knock.type = 'square'
  knock.frequency.setValueAtTime(down ? 260 : 340, t)
  knock.frequency.exponentialRampToValueAtTime(down ? 120 : 200, t + 0.03)
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 900
  const kg = a.createGain()
  kg.gain.setValueAtTime((down ? 0.07 : 0.025) * level, t + 0.002)
  kg.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
  knock.connect(lp).connect(kg).connect(a.destination)
  knock.start(t + 0.002)
  knock.stop(t + 0.045)
  // a faint second snap just after the first, as the switch's leaf settles
  if (down) snap(0.014, 2400, 0.06)
}
