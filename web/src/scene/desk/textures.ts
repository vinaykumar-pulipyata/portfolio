import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'
import { canvas, seeded } from '../shared/canvas'

/** Walnut-like desk surface: base colour, long grain lines, a little speckle. Colour data (sRGB). */
export function woodTexture(): CanvasTexture {
  const size = 512
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const rand = seeded(23)
  ctx.fillStyle = '#4a3525'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 160; i++) {
    const x = rand() * size
    const dark = rand() < 0.6
    ctx.strokeStyle = dark ? `rgba(32,21,13,${0.05 + rand() * 0.14})` : `rgba(120,88,60,${0.04 + rand() * 0.09})`
    ctx.lineWidth = 0.6 + rand() * 3
    ctx.beginPath()
    ctx.moveTo(x, 0)
    const wobble = 2 + rand() * 6
    for (let y = 0; y <= size; y += 32) ctx.lineTo(x + Math.sin(y * 0.021 + i) * wobble, y)
    ctx.stroke()
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(20,12,6,${rand() * 0.09})`
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 6)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(7, 7)
  t.anisotropy = 8
  return t
}

/** Soft elliptical shadow that grounds the laptop on the desk. Alpha only. */
export function contactShadowTexture(): CanvasTexture {
  const c = canvas(256, 256)
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128)
  g.addColorStop(0, 'rgba(0,0,0,0.85)')
  g.addColorStop(0.55, 'rgba(0,0,0,0.35)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new CanvasTexture(c)
  t.minFilter = LinearFilter
  return t
}
