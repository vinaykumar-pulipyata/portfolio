import LottieIcon from '../site/LottieIcon'
import loader from '../site/lottie/loader.json'
import { useEffect, useRef, useState } from 'react'
import { BOOT_TASKS, useBootStatus } from './loading'
import { loadDeskStill, paintStill } from './sceneStill'
import { DISPERSE_MS, startParticles } from '../title/particles'
import './LoadScreen.css'

/** How long the desk takes to gather from its particles. The room is not built until then (see App): building it stops the page. */
export const ASSEMBLE_MS = 1500
const MIN_MS = ASSEMBLE_MS + 300 // shown for at least this long, so the desk is whole before it breaks apart
const GIVE_UP_MS = 12000 // a step that never reports in counts as failed, and the page carries on without waiting

/**
 * The loading screen: the desk as the camera first sees it (a still of the real scene), made of dots. While the page prepares the 3D room underneath, the desk sits there, whole; building the
 * room stops the page for a while, so the picture is not animated by script during that time (a slow breathing is a CSS animation, which
 * keeps going). When everything is ready the particles blow apart, left to right, onto the room itself. `onReady` is called as that starts
 * (the laptop can already start to open) and `onGone` when it is over.
 */
export default function LoadScreen({ onReady, onGone }: { onReady: () => void; onGone: () => void }) {
  const status = useBootStatus()
  const [elapsed, setElapsed] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const picture = useRef<ReturnType<typeof startParticles>>(null)
  const done = useRef(false)

  useEffect(() => {
    if (!canvas.current) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cv = canvas.current
    let alive = true
    loadDeskStill().then((img) => {
      if (alive && img) picture.current = startParticles(cv, paintStill(img), reduced)
    })
    return () => {
      alive = false
      picture.current?.stop()
      picture.current = null
    }
  }, [])

  useEffect(() => {
    const start = performance.now()
    const t = setInterval(() => setElapsed(performance.now() - start), 100)
    return () => clearInterval(t)
  }, [])

  const settled = BOOT_TASKS.every((t) => status[t.id] !== 'pending') || elapsed >= GIVE_UP_MS
  const ready = settled && elapsed >= MIN_MS

  useEffect(() => {
    if (!ready || done.current) return
    done.current = true
    setLeaving(true)
    picture.current?.disperse()
    onReady()
    const t = setTimeout(onGone, DISPERSE_MS + 100)
    return () => clearTimeout(t)
  }, [ready, onReady, onGone])

  return (
    <main className={`load${leaving ? ' load--leaving' : ''}`} role="status" aria-label="Loading">
      <canvas className="load__desk" ref={canvas} aria-hidden="true" />
      {/* a small ring that turns while the page loads (a Lottie) */}
      <LottieIcon className="load__spin" data={loader} size={44} loop hideIfReduced />
    </main>
  )
}
