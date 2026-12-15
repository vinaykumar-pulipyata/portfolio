// One place for time and for everything that changes slowly over it. Every motion in the hologram is a pure function of `t`
// (seconds) or of the smoothed values here, so it is deterministic and the same at any frame rate.
import { type Shared } from './shaders'

export interface Beam {
  /** Where its leading edge points (radians). */
  angle: number
  /** 0 to 1: fades in, sweeps and fades out. */
  alpha: number
}

export class AnimationController {
  t = 0
  dt = 0
  /** 0 to 1, eased: the hologram is "energised" (toggled by clicking the core). */
  energy = 0
  private energyTarget = 0
  /** 0 to 1: the glow of the shock running through it right after a click (rises fast, decays slowly). */
  pulse = 0
  /** 0 to 1 while the click's shock ring expands; -1 when there is none. */
  shock = -1
  beams: Beam[] = [
    { angle: 0, alpha: 0 },
    { angle: 0, alpha: 0 },
  ]

  /** Beams: a sweep of 2.6 s every 11 s (and one every 14 s, offset), through about 100 degrees each time, never twice from the same angle. */
  private static readonly SCHEDULE = [
    { period: 11, offset: 4, length: 2.6, span: 1.75, from: 2.3 },
    { period: 14, offset: 10.5, length: 2.2, span: -1.5, from: 4.1 },
  ] as const

  private shared: Shared

  constructor(shared: Shared) {
    this.shared = shared
  }

  /** Click on the core: energise it with a shock, or settle it back to its resting state. */
  toggle() {
    this.energyTarget = this.energyTarget > 0.5 ? 0 : 1
    this.shock = 0
    this.pulse = 1
  }

  update(dt: number) {
    this.dt = dt
    this.t += dt
    this.energy += (this.energyTarget - this.energy) * (1 - Math.exp(-dt * 1.8))
    this.pulse *= Math.exp(-dt * 1.5)
    if (this.shock >= 0) {
      this.shock += dt / 1.8
      if (this.shock >= 1) this.shock = -1
    }
    AnimationController.SCHEDULE.forEach((b, i) => {
      const cycle = Math.floor((this.t - b.offset) / b.period)
      const local = this.t - b.offset - cycle * b.period
      const beam = this.beams[i]
      if (this.t < b.offset || local > b.length) {
        beam.alpha = 0
        return
      }
      const p = local / b.length
      beam.angle = b.from * (cycle + 1) + b.span * p
      beam.alpha = Math.pow(Math.sin(Math.PI * p), 1.5)
    })
    this.shared.uTime.value = this.t
    this.shared.uEnergy.value = this.energy
    this.shared.uPulse.value = this.pulse
  }
}

/** The view of the animation the systems read each frame. */
export type Anim = Pick<AnimationController, 't' | 'dt' | 'energy' | 'pulse' | 'shock' | 'beams'>
