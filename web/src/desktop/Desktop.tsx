import { useEffect, useMemo, useRef, useState } from 'react'
import { apps, type AppId } from './apps'
import { useWindows } from './useWindows'
import MenuBar from './MenuBar'
import Dock from './Dock'
import Window from './Window'
import ShutdownOverlay from './ShutdownOverlay'
import JarvisBackground from './JarvisBackground'
import { playMouseClick } from '../scene/shared/sound'
import { DesktopContext } from './DesktopContext'
import { useViewport } from './ViewportContext'
import './desktop.css'

const CLOSE_STEP_MS = 220 // gap between closing one window and the next
const COUNTDOWN_FROM = 5 // the dialog stays up for this many seconds

/** `onShutdown` fires once the countdown ends; the parent then turns the screen off and restarts everything. */
export default function Desktop({ onShutdown }: { onShutdown: () => void }) {
  const [state, dispatch] = useWindows()
  const wins = Object.values(state.wins)
  const viewport = useViewport() // the size the portfolio is laid out in (inside the laptop's screen it is not the window's)
  const vp = useRef(viewport) // the auto-open below reads it once, when it fires
  const [phase, setPhase] = useState<'idle' | 'closing' | 'countdown'>('idle')
  const [count, setCount] = useState(COUNTDOWN_FROM)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  // the hologram is the desktop's background, always; with no window showing it gets the full frame rate, and with windows over it a calmer one
  const empty = wins.every((w) => w.minimized)

  const running = useMemo(() => new Set<AppId>(wins.map((w) => w.id)), [wins])

  const open = (id: AppId) =>
    dispatch({ type: 'open', id, vw: viewport.w, vh: viewport.h })
  const close = (id: AppId) => dispatch({ type: 'close', id })

  const later = (ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms))
  }

  // Once the desktop has settled, open About slowly, like an app launching on its own.
  useEffect(() => {
    const t = setTimeout(
      () =>
        dispatch({ type: 'open', id: 'about', vw: vp.current.w, vh: vp.current.h, slow: true }),
      900,
    )
    timers.current.push(t)
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [dispatch])

  /** Close every open window (topmost first), open one thank-you + countdown dialog (5 s), then hand over to the parent. */
  const shutdown = () => {
    if (phase !== 'idle') return
    setPhase('closing')
    const open = [...wins].sort((a, b) => b.z - a.z)
    open.forEach((w, i) => later(i * CLOSE_STEP_MS, () => dispatch({ type: 'close', id: w.id })))
    const start = open.length ? open.length * CLOSE_STEP_MS + 250 : 0
    later(start, () => {
      setCount(COUNTDOWN_FROM)
      setPhase('countdown')
    })
    for (let n = 1; n < COUNTDOWN_FROM; n++) later(start + n * 1000, () => setCount(COUNTDOWN_FROM - n))
    later(start + COUNTDOWN_FROM * 1000, onShutdown)
  }

  return (
    <DesktopContext.Provider value={{ open, close }}>
      <div className="desktop" onPointerDown={() => playMouseClick(true)} onPointerUp={() => playMouseClick(false)}>
        <JarvisBackground calm={!empty} w={viewport.w} h={viewport.h} />
        <MenuBar />
        <main className="desktop__area">
          {apps.map((a) => {
            const w = state.wins[a.id]
            return w ? <Window key={a.id} win={w} dispatch={dispatch} /> : null
          })}
        </main>
        <Dock running={running} onOpen={open} onShutdown={shutdown} />
        {phase !== 'idle' && <ShutdownOverlay phase={phase} count={count} />}
      </div>
    </DesktopContext.Provider>
  )
}
