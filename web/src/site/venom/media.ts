import { createVenomGL } from './venomGL'
import { GRID_W, SymbioteSim } from './sim'

export type Source = string | HTMLCanvasElement

// Pictures are kept once they are loaded and decoded, so the takeover that starts on a click finds them ready (see `warmVenom`).
const images = new Map<string, Promise<HTMLImageElement>>()
const loadUrl = (src: string) => {
  let p = images.get(src)
  if (!p) {
    p = new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.decoding = 'async'
      i.onload = () => void (i.decode ? i.decode().catch(() => {}).then(() => res(i)) : res(i))
      i.onerror = () => {
        images.delete(src)
        rej(new Error(src))
      }
      i.src = src
    })
    images.set(src, p)
  }
  return p
}
export const load = (src: Source) => (typeof src !== 'string' ? Promise.resolve(src) : loadUrl(src))

/** The silhouette of a picture on the sim's grid, and whether the symbiote that takes it is white (a dark picture) or black (a light one). */
export function silhouette(a: HTMLImageElement | HTMLCanvasElement, aspect: number, tone?: 'black' | 'white') {
  const gh = Math.round(GRID_W * aspect)
  const probe = document.createElement('canvas')
  probe.width = GRID_W
  probe.height = gh
  const pc = probe.getContext('2d', { willReadFrequently: true })
  if (!pc) return null
  pc.drawImage(a, 0, 0, GRID_W, gh)
  const px = pc.getImageData(0, 0, GRID_W, gh).data
  const alpha = new Uint8Array(GRID_W * gh)
  let lum = 0
  let cnt = 0
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = px[i * 4 + 3]
    if (alpha[i] > 200) {
      lum += 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]
      cnt++
    }
  }
  // the dominant colour decides the symbiote's: opposite to it
  return { alpha, white: tone ? tone === 'white' : cnt > 0 && lum / cnt < 118 }
}

/**
 * Does, once and out of sight, everything the first takeover would otherwise do at the moment of the click: fetch and decode both pictures, run the
 * silhouette and the sim's set-up, compile the shader and upload the textures into a small canvas that is then thrown away. After this the first
 * takeover starts as fast as the later ones do.
 */
export async function warmVenom(from: string, to: string) {
  try {
    const [a, b] = await Promise.all([loadUrl(from), loadUrl(to)])
    const aspect = a.naturalHeight / a.naturalWidth
    const sil = silhouette(a, aspect)
    if (!sil) return
    const sim = new SymbioteSim(sil.alpha, aspect, 1, { head: true })
    sim.step(0.016)
    const canvas = document.createElement('canvas')
    const gl = createVenomGL(canvas, a, b, GRID_W, sim.h, 1, aspect, sil.white ? 1 : 0)
    if (!gl) return
    gl.resize(64, 64, 1)
    gl.draw(sim.field, sim.t, 0)
    gl.dispose()
  } catch {
    // nothing to warm: the takeover will do it all itself
  }
}
