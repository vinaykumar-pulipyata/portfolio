import { useEffect, useRef } from 'react'
import type { JarvisScene } from './jarvis/JarvisScene'
import './jarvis.css'

// The desktop's background: a holographic, JARVIS-inspired intelligence floating in pure black (see ./jarvis). It is made of real
// 3D geometry in its own Three.js scene. Its code is loaded, and the scene built, as soon as the desktop is there. It is always
// drawn: at the full frame rate while the desktop is empty, and at about 30 frames a second while windows cover most of it.
// With reduced motion it is drawn once, held still.

const CALM_MS = 1000 / 30 // the longest wait between frames while windows are over it

/** The animated hologram behind the desktop; `calm` is true while windows are showing over it. */
export default function JarvisBackground({ calm, w, h }: { calm: boolean; w: number; h: number }) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<JarvisScene | null>(null)
  const calmRef = useRef(calm)
  const size = useRef({ w, h })
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    calmRef.current = calm
  }, [calm])

  // the scene and its loop: the scene is created the first time it is wanted, and lives until the desktop goes
  useEffect(() => {
    const el = host.current
    if (!el) return
    const canvas = document.createElement('canvas')
    canvas.className = 'jarvis__canvas'
    el.appendChild(canvas)
    let raf = 0
    let drawn = 0 // when it was last drawn
    let still = false
    let loading = false
    let gone = false
    const ratioFor = (cw: number, ch: number) => Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2.6e6 / (cw * ch)))

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (calmRef.current && now - drawn < CALM_MS - 2) return // windows are over it: about 30 frames a second is plenty
      const dt = Math.min((now - drawn) / 1000, 0.05) // time since it was last drawn, so it runs at the same speed at either rate
      if (!scene.current) {
        if (!loading) {
          loading = true
          void import('./jarvis/JarvisScene').then(({ JarvisScene: Scene }) => {
            if (!gone) scene.current = new Scene(canvas, size.current.w, size.current.h, ratioFor(size.current.w, size.current.h))
          })
        }
        return // it fades in over black once the code has loaded
      }
      if (reduced.current) {
        if (!still) {
          for (let i = 0; i < 90; i++) scene.current.frame(0.05) // run it on to a pleasing moment, then hold it still
          still = true
        }
        return
      }
      drawn = now
      scene.current.frame(dt)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      gone = true
      cancelAnimationFrame(raf)
      scene.current?.dispose()
      scene.current = null
      canvas.remove()
    }
  }, [])

  // a new size for the desktop: fit the hologram to it
  useEffect(() => {
    size.current = { w, h }
    scene.current?.resize(w, h, Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2.6e6 / (w * h))))
  }, [w, h])

  // the pointer leans the view a little; a click on the core energises the hologram
  useEffect(() => {
    const el = host.current
    if (!el) return
    const rect = () => el.getBoundingClientRect()
    const onMove = (e: PointerEvent) => {
      if (reduced.current) return
      const r = rect()
      scene.current?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    }
    const onClick = (e: MouseEvent) => {
      const r = rect()
      // the page may be scaled or warped onto the laptop's screen: work in the canvas's own pixels
      scene.current?.click(((e.clientX - r.left) / r.width) * size.current.w, ((e.clientY - r.top) / r.height) * size.current.h)
    }
    window.addEventListener('pointermove', onMove)
    el.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('pointermove', onMove)
      el.removeEventListener('click', onClick)
    }
  }, [])

  return <div ref={host} className="jarvis" aria-hidden="true" />
}
