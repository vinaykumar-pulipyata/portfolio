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

/**
 * How rough the walnut is, point by point: the open pores along the dark grain lines are rougher, the pale streaks are smoother and polished.
 * It replays the colour map's random line sequence (same seed and draw order), so the roughness follows the same grain. Data, not colour.
 */
export function woodRoughness(): CanvasTexture {
  const size = 512
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const rand = seeded(23)
  ctx.fillStyle = 'rgb(150,150,150)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 160; i++) {
    const x = rand() * size
    const dark = rand() < 0.6
    const a = 0.05 + rand() * 0.14 // (the colour map draws the pale streaks with a different alpha range; the order of the draws is what matters)
    const lw = 0.6 + rand() * 3
    const wobble = 2 + rand() * 6
    ctx.strokeStyle = dark ? `rgba(205,205,205,${Math.min(0.9, a * 3.2)})` : `rgba(105,105,105,${Math.min(0.9, a * 3.2)})`
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x, 0)
    for (let y = 0; y <= size; y += 32) ctx.lineTo(x + Math.sin(y * 0.021 + i) * wobble, y)
    ctx.stroke()
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 4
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

/** Light oak floorboards: planks in slightly different tones with dark seams and fine grain. Colour data (sRGB). */
export function floorTexture(): CanvasTexture {
  const size = 512
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const rand = seeded(31)
  const planks = 4 // across the tile
  const w = size / planks
  for (let i = 0; i < planks; i++) {
    // each column is cut into boards of different lengths, with the joints staggered
    let y = -rand() * 200
    while (y < size) {
      const len = 180 + rand() * 220
      const tone = 150 + rand() * 26
      ctx.fillStyle = `rgb(${tone + 14},${tone - 2},${tone - 34})`
      ctx.fillRect(i * w, y, w, len)
      for (let k = 0; k < 14; k++) {
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(90,60,30,0.10)' : 'rgba(230,200,160,0.10)'
        ctx.lineWidth = 0.6 + rand() * 1.6
        const x = i * w + rand() * w
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + (rand() - 0.5) * 6, y + len)
        ctx.stroke()
      }
      ctx.fillStyle = 'rgba(40,26,14,0.55)'
      ctx.fillRect(i * w, y, w, 1.5) // the end joint
      y += len
    }
    ctx.fillStyle = 'rgba(40,26,14,0.5)'
    ctx.fillRect(i * w, 0, 1.5, size) // the long seam
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}
