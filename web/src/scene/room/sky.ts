// The sky outside the window, drawn from the visitor's local time. Pure canvas and maths, no React.
//
// Sun: rises at 06:00, crosses the window, sets at 18:00. Moon: crosses from 18:00 to 06:00, with
// the real phase for the date (from the lunar cycle of 29.53 days). Stars and a dark sky at night,
// warm colours around sunrise and sunset.
import { seeded } from '../shared/canvas'

export const SKY_W = 640
export const SKY_H = 500

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export interface SkyState {
  /** Hours since midnight, local time. */
  hour: number
  /** Height of the sun: 1 at noon, 0 on the horizon, -1 at midnight. */
  sun: number
  day: number
  dusk: number
  night: number
  /** Moon phase: 0 new, 0.5 full. */
  moonPhase: number
}

export function skyAt(date: Date): SkyState {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  const sun = Math.sin(((hour - 6) / 12) * Math.PI)
  const day = smooth(0.05, 0.4, sun)
  const night = 1 - smooth(-0.3, 0, sun)
  const dusk = Math.max(0, 1 - day - night)
  const age = (((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.530588853 + 29.530588853) % 29.530588853
  return { hour, sun, day, dusk, night, moonPhase: age / 29.530588853 }
}

/** Blend three colours by the day / dusk / night weights. */
export function blend(s: SkyState, day: string, dusk: string, night: string): RGB {
  const d = hex(day)
  const u = hex(dusk)
  const n = hex(night)
  const sum = s.day + s.dusk + s.night || 1
  return [0, 1, 2].map((i) => (d[i] * s.day + u[i] * s.dusk + n[i] * s.night) / sum) as RGB
}
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`

/** Where a body is on its arc across the window: `p` runs 0 (rising, left) to 1 (setting, right). */
function arc(p: number): { x: number; y: number } {
  const horizon = SKY_H * 0.78
  return { x: SKY_W * (0.12 + 0.76 * p), y: horizon - Math.sin(Math.PI * clamp01(p)) * SKY_H * 0.5 }
}

function drawMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, phase: number, alpha: number) {
  const glow = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 4)
  glow.addColorStop(0, `rgba(190,205,255,${0.28 * alpha})`)
  glow.addColorStop(1, 'rgba(190,205,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(cx - r * 4, cy - r * 4, r * 8, r * 8)
  // the dark side, faintly visible
  ctx.fillStyle = `rgba(40,50,80,${0.85 * alpha})`
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  // the lit part: one limb half-circle plus the terminator, an ellipse of width cos(2 pi phase)
  const k = Math.cos(phase * 2 * Math.PI)
  const side = phase < 0.5 ? 1 : -1 // waxing: lit on the right
  ctx.fillStyle = `rgba(240,240,225,${alpha})`
  ctx.beginPath()
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + (i / 24) * Math.PI
    ctx.lineTo(cx + side * r * Math.cos(a), cy + r * Math.sin(a))
  }
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 - (i / 24) * Math.PI
    ctx.lineTo(cx + side * k * r * Math.cos(a), cy + r * Math.sin(a))
  }
  ctx.closePath()
  ctx.fill()
  // the dark seas and a few craters, only where the moon is lit
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.98, 0, Math.PI * 2)
  ctx.clip()
  ctx.globalAlpha = 0.22 * alpha
  ctx.fillStyle = '#7d8190'
  for (const [dx, dy, rx, ry] of [[-0.25, -0.2, 0.34, 0.24], [0.2, -0.05, 0.28, 0.3], [-0.05, 0.38, 0.3, 0.16], [0.42, 0.3, 0.14, 0.12]]) {
    ctx.beginPath()
    ctx.ellipse(cx + dx * r, cy + dy * r, rx * r, ry * r, 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 0.16 * alpha
  ctx.fillStyle = '#8a8d98'
  for (const [dx, dy, cr] of [[-0.3, -0.25, 0.18], [0.25, 0.1, 0.22], [-0.1, 0.45, 0.12], [0.4, -0.4, 0.1]]) {
    ctx.beginPath()
    ctx.arc(cx + dx * r, cy + dy * r, cr * r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function drawSky(ctx: CanvasRenderingContext2D, date: Date) {
  const s = skyAt(date)
  const top = blend(s, '#3f86d4', '#34436f', '#070b1f')
  const low = blend(s, '#bfe0f7', '#f2915a', '#1d2b55')

  const g = ctx.createLinearGradient(0, 0, 0, SKY_H * 0.8)
  g.addColorStop(0, css(top))
  g.addColorStop(1, css(low))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SKY_W, SKY_H)

  // a band of haze just above the horizon, where the sky is thickest
  const haze = ctx.createLinearGradient(0, SKY_H * 0.45, 0, SKY_H * 0.82)
  haze.addColorStop(1, css(blend(s, '#ffffff', '#ffb98a', '#3a4b86'), 0.35))
  haze.addColorStop(0, css(low, 0))
  haze.addColorStop(1, css(blend(s, '#ffffff', '#ffb98a', '#3a4b86'), 0.35))
  ctx.fillStyle = haze
  ctx.fillRect(0, SKY_H * 0.45, SKY_W, SKY_H * 0.55) // the hills are painted over its lower part

  // stars
  if (s.night > 0.02) {
    const rand = seeded(7)
    for (let i = 0; i < 110; i++) {
      const x = rand() * SKY_W
      const y = rand() * SKY_H * 0.7
      const size = 0.6 + rand() * 1.4
      const tw = 0.5 + 0.5 * rand()
      ctx.fillStyle = `rgba(255,255,245,${s.night * tw * (1 - y / (SKY_H * 0.9))})`
      ctx.fillRect(x, y, size, size)
    }
    for (let i = 0; i < 6; i++) {
      const x = rand() * SKY_W
      const y = rand() * SKY_H * 0.5
      const gl = ctx.createRadialGradient(x, y, 0, x, y, 9)
      gl.addColorStop(0, `rgba(255,252,235,${0.9 * s.night})`)
      gl.addColorStop(1, 'rgba(255,252,235,0)')
      ctx.fillStyle = gl
      ctx.fillRect(x - 9, y - 9, 18, 18)
    }
  }

  // sun
  const p = (s.hour - 6) / 12
  if (p > -0.06 && p < 1.06) {
    const { x, y } = arc(p)
    const r = 70 + 40 * s.dusk
    const glow = ctx.createRadialGradient(x, y, 4, x, y, r * 2.4)
    glow.addColorStop(0, css(blend(s, '#fff6d8', '#ffc58a', '#ffffff'), 0.95))
    glow.addColorStop(0.25, css(blend(s, '#ffe9a8', '#ff9a5a', '#ffffff'), 0.4))
    glow.addColorStop(1, 'rgba(255,200,120,0)')
    ctx.fillStyle = glow
    ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8)
    ctx.fillStyle = css(blend(s, '#fffbe8', '#ffd9a0', '#ffffff'))
    ctx.beginPath()
    ctx.arc(x, y, 24 + 4 * s.dusk, 0, Math.PI * 2)
    ctx.fill()
  }

  // moon
  const n = (((s.hour - 18) % 24) + 24) % 24 / 12
  if (n >= 0 && n <= 1) {
    const { x, y } = arc(n)
    drawMoon(ctx, x, y, 26, s.moonPhase, smooth(0, 0.1, n) * smooth(1, 0.9, n))
  }

  // soft clouds, drifting a little through the day
  const cloudAlpha = 0.75 * s.day + 0.5 * s.dusk + 0.1 * s.night
  if (cloudAlpha > 0.02) {
    const rand = seeded(11)
    const cloud = blend(s, '#ffffff', '#f6c7b0', '#4a5578')
    const drift = (s.hour * 22) % (SKY_W + 240)
    for (let i = 0; i < 5; i++) {
      const cx = ((rand() * (SKY_W + 240) + drift) % (SKY_W + 240)) - 120
      const cy = SKY_H * (0.12 + rand() * 0.36)
      const w = 70 + rand() * 80
      ctx.fillStyle = css(blend(s, '#c9d6e6', '#b98a8c', '#2c3552'), cloudAlpha * 0.5) // the shaded underside
      for (let j = 0; j < 5; j++) {
        ctx.beginPath()
        ctx.ellipse(cx + (j - 2) * w * 0.28, cy + 6 + Math.sin(j * 2.1) * 6, w * 0.34, w * 0.14, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = css(cloud, cloudAlpha * 0.6)
      for (let j = 0; j < 5; j++) {
        ctx.beginPath()
        ctx.ellipse(cx + (j - 2) * w * 0.28, cy + Math.sin(j * 2.1) * 6, w * 0.34, w * 0.16, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // distant hills along the bottom
  ctx.fillStyle = css(blend(s, '#6f8f78', '#2d2638', '#060810'))
  ctx.beginPath()
  ctx.moveTo(0, SKY_H)
  for (let x = 0; x <= SKY_W; x += 16) ctx.lineTo(x, SKY_H * 0.84 + Math.sin(x * 0.011) * 16 + Math.sin(x * 0.031 + 2) * 7)
  ctx.lineTo(SKY_W, SKY_H)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = css(blend(s, '#4f6f5c', '#1f1a29', '#04050b'))
  ctx.beginPath()
  ctx.moveTo(0, SKY_H)
  for (let x = 0; x <= SKY_W; x += 16) ctx.lineTo(x, SKY_H * 0.92 + Math.sin(x * 0.017 + 1) * 10)
  ctx.lineTo(SKY_W, SKY_H)
  ctx.closePath()
  ctx.fill()
}

/** How the room is lit from the sky right now. */
export function lightingAt(s: SkyState) {
  return {
    key: blend(s, '#fff1e0', '#ffb88a', '#8da4d8'),
    keyI: 2.1 * s.day + 1.4 * s.dusk + 0.8 * s.night,
    hemiI: 0.28 * s.day + 0.22 * s.dusk + 0.16 * s.night,
    rim: blend(s, '#ffe9c4', '#ff9b66', '#9db4ff'),
    rimI: 45 * s.day + 60 * s.dusk + 32 * s.night,
  }
}
