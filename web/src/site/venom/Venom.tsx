import { useEffect, useRef } from 'react'
import { createVenomGL } from './venomGL'
import { GRID_W, SymbioteSim } from './sim'
import { load, silhouette, type Source } from './media'

const size = (s: HTMLImageElement | HTMLCanvasElement) => (s instanceof HTMLImageElement ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height })

interface Props {
  /** What is shown now, and what it becomes: image URLs, or canvases (the name is drawn into canvases). They must share the same size and framing. */
  from: Source
  to: Source
  /** The colour of the symbiote. Left out, it is chosen from the original: the opposite of its dominant colour (a light portrait is taken by black, a dark one by white). */
  tone?: 'black' | 'white'
  /** A figure keeps its head clear; lettering has no head. */
  head?: boolean
  /** About halfway, when the black is the main thing on screen: the moment for the rest of the page to follow. */
  onMid: () => void
  /** The takeover is over and has melted into the real thing underneath. */
  onDone: () => void
  /** How far the takeover has got, 0 to 1, every frame (the rest of the page can follow it: the sky turns with it). */
  onProgress?: (p: number) => void
}

/**
 * The symbiote takeover, drawn over something. It fills its parent (the visible window onto the thing: the picture runs from the top-left at the
 * parent's width, and the parent crops the rest), shows the original, and ends on the supplied final picture exactly. Then it puts the real thing
 * under itself (the parent gets data-settled) and melts off it, so there is no swap you can see.
 */
export default function Venom({ from, to, tone, head = true, onMid, onDone, onProgress }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cb = useRef({ onMid, onDone, onProgress })
  useEffect(() => {
    cb.current = { onMid, onDone, onProgress }
  })

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    let dead = false
    let raf = 0
    let timer = 0
    let dispose = () => {}
    let midFired = false
    delete host.dataset.settled
    delete host.dataset.live
    const bail = () => {
      if (!midFired) cb.current.onMid()
      cb.current.onDone()
    }

    Promise.all([load(from), load(to)])
      .then(([a, b]) => {
        if (dead) return
        const dim = size(a)
        const aspect = dim.h / dim.w
        const hostW = host.clientWidth
        const hostH = host.clientHeight
        const crop = Math.min(1, hostH / (hostW * aspect))
        // the silhouette on the sim's grid
        const sil = silhouette(a, aspect, tone)
        if (!sil) return bail()
        const { alpha, white } = sil

        const sim = new SymbioteSim(alpha, aspect, crop, { head })
        const gl = createVenomGL(canvas, a, b, GRID_W, sim.h, crop, aspect, white ? 1 : 0)
        if (!gl) return bail()
        const fit = () => gl.resize(host.clientWidth, host.clientHeight, Math.min(window.devicePixelRatio || 1, 2))
        fit()
        const ro = new ResizeObserver(fit)
        ro.observe(host)
        dispose = () => {
          ro.disconnect()
          gl.dispose()
        }

        let last = performance.now()
        const frame = (now: number) => {
          if (dead) return
          const dt = (now - last) / 1000
          last = now
          sim.step(dt)
          const fin = sim.settle()
          gl.draw(sim.field, sim.t, fin)
          cb.current.onProgress?.(Math.min(1, sim.t / 8.6)) // it is over by about 8.2 to 9.6 on the sim's clock
          host.dataset.live = '1'
          if (!midFired && sim.t > 5.0) {
            midFired = true
            cb.current.onMid()
          }
          if (fin >= 1) {
            cb.current.onProgress?.(1)
            if (!midFired) cb.current.onMid()
            // the real thing is put under the canvas, and the canvas melts off it
            host.dataset.settled = '1'
            canvas.classList.add('venom--out')
            timer = window.setTimeout(() => cb.current.onDone(), 550)
            return
          }
          raf = requestAnimationFrame(frame)
        }
        raf = requestAnimationFrame(frame)
      })
      .catch(bail)

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      dispose()
      delete host.dataset.settled
      delete host.dataset.live
    }
  }, [from, to, tone, head])

  return <canvas ref={ref} className="venom" aria-hidden="true" />
}
