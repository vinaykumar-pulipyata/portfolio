import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { canvas, seeded } from '../shared/canvas'

/**
 * Roughness variation for bead-blasted, anodised aluminium: fine grain plus a faint directional
 * streak. A data texture (green channel multiplies the material's roughness), so no colour space.
 */
export function brushedTexture(): CanvasTexture {
  const size = 256
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const rand = seeded(7)
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    const streak = (rand() - 0.5) * 12 // one offset per row: faint horizontal brushing
    for (let x = 0; x < size; x++) {
      const v = 150 + streak + (rand() - 0.5) * 26 // around 0.59, so roughness 0.58 becomes about 0.34
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(3, 3)
  t.anisotropy = 4
  return t
}

/**
 * The switched-on panel. Its centre is exactly #050805, the colour of the loading screen that
 * takes over, so the hand-off from 3D to the boot lines is seamless. The corners fall off a
 * little, like a real panel's black level.
 */
export function screenTexture(): CanvasTexture {
  const w = 256
  const h = 160
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#050805'
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.7)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.5)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
