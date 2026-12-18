import { Component, Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import BootScreen from './boot/BootScreen'
import { markDone, markFailed } from './boot/loading'
import { iconUrls, preloadImages } from './boot/preload'
import TitleScreen from './title/TitleScreen'
import Desktop from './desktop/Desktop'
import StartHint from './scene/ui/StartHint'
import QuickLinks from './scene/ui/QuickLinks'
import WatchViewOptions from './watch/WatchViewOptions'
import LaptopFrame from './LaptopFrame'
import { useEmbedded } from './useScreen'
import { canEmbed as canEmbedAt, screenRect } from './scene/screenFit'

// Three.js is large, so it is fetched as its own chunk. The fetch starts the moment the page loads and
// is one of the real steps the boot screen waits for, together with the desk's icons.
const loadScene = () => import('./scene/Scene')
const Scene = lazy(loadScene)

// A window too small for the laptop's screen (a phone, a portrait tablet) shows the portfolio full screen, so the 3D room would only
// cost download, GPU time and battery. It is decided once, when the page loads: such a window never fetches or builds the scene, skips
// the boot screen (its steps are the scene's) and goes straight to the title. This is the same path as when the scene cannot start.
// If the window later grows (a rotation to landscape, a bigger window) the page stays full screen; a reload brings the room back.
const NO_SCENE = !canEmbedAt(window.innerWidth, window.innerHeight)
if (!NO_SCENE) {
  loadScene().then(
    () => markDone('three'),
    () => markFailed('three'),
  )
}
preloadImages(iconUrls()).then(
  () => markDone('icons'),
  () => markFailed('icons'),
)

// 1. boot: the page prepares the 3D scene (the boot lines are real steps), hidden underneath
// 2. walk: the camera walks toward the window, turns to the desk and sits down
// 3. the closed laptop waits for a click
// 4. the laptop opens and the camera leans in, stopping short so the laptop's frame stays in view
// 5. title (on the laptop's screen), shown for 2 s, then the desktop loads by itself
// 6. desktop + dock, on the laptop's screen
// Move the mouse away from the screen -> 'away': the camera eases back to the desk, the laptop stays open. Click it to return.
// Shut Down (in the dock) -> 'off': the display goes dark, the camera eases back to the desk and the lid closes -> 'closed', waiting for a click
// again (no reload and no boot; the desktop is reset, so the next visit starts at the title). Without the 3D scene it is a black screen, then boot.
type Stage = 'boot' | 'walk' | 'closed' | 'opening' | 'title' | 'desktop' | 'away' | 'off'

const OFF_MS = 2700 // the shutdown: the camera eases back (1.5 s) and the lid swings shut, then the laptop waits closed
const OFF_PLAIN_MS = 2000 // without the 3D scene: a black screen for this long, then start-up replays
const AWAY_MARGIN = 80 // px outside the screen the pointer must go ...
const AWAY_AFTER_MS = 1200 // ... and stay for this long, to go back to the desk (long enough that a slip of the mouse does not end the visit)

/** If the 3D scene cannot start (no WebGL, for instance), the page carries on without it instead of going blank. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const [stage, setStage] = useState<Stage>(NO_SCENE ? 'title' : 'boot')
  const [titleGone, setTitleGone] = useState(false)
  const [sceneGone, setSceneGone] = useState(NO_SCENE)
  const [entered, setEntered] = useState(false) // the desktop has been reached at least once (it stays mounted from then on, so its windows are kept)
  const [hint, setHint] = useState(false)
  const [cycle, setCycle] = useState(0) // bumping this remounts everything with fresh state (only used when there is no 3D scene)
  const canEmbed = useEmbedded()
  const embedded = canEmbed && !sceneGone // the portfolio goes inside the laptop's screen (otherwise full screen)

  // after boot: the walk to the desk, unless the 3D scene could not start
  const afterBoot = useCallback(() => setStage(sceneGone ? 'title' : 'walk'), [sceneGone])
  const arrive = useCallback(() => setStage((s) => (s === 'walk' ? 'closed' : s)), [])
  const start = useCallback(() => setStage((s) => (s === 'closed' || s === 'away' ? 'opening' : s)), [])
  const toTitle = useCallback(() => setStage((s) => (s === 'opening' ? (entered ? 'desktop' : 'title') : s)), [entered])
  const toDesktop = useCallback(() => {
    setEntered(true)
    setStage('desktop')
  }, [])
  const toOff = useCallback(() => setStage('off'), [])
  const sceneFailed = useCallback(() => {
    setSceneGone(true)
    setStage((s) => (s === 'boot' || s === 'walk' || s === 'closed' || s === 'opening' ? 'title' : s))
  }, [])

  // After the title's two seconds: let it fade out.
  useEffect(() => {
    if (stage !== 'desktop') return
    const a = setTimeout(() => setTitleGone(true), 600)
    return () => clearTimeout(a)
  }, [stage])

  // The first time the desktop appears, a hint says how to get back to the desk.
  useEffect(() => {
    if (stage !== 'desktop' || !embedded || hint) return
    const on = setTimeout(() => setHint(true), 1200)
    return () => clearTimeout(on)
  }, [stage, embedded, hint])
  useEffect(() => {
    if (!hint) return
    const off = setTimeout(() => setHint(false), 5200)
    return () => clearTimeout(off)
  }, [hint])

  // Taking the mouse away from the laptop's screen goes back to the desk. It only counts once the mouse has been on
  // the screen (so it does not trigger the moment you arrive), and the mouse has to stay away for a moment.
  const armed = useRef(false)
  useEffect(() => {
    if (stage !== 'desktop' || !embedded) {
      armed.current = false
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const onMove = (e: PointerEvent) => {
      const r = screenRect(window.innerWidth, window.innerHeight)
      const inside = e.clientX > r.x - AWAY_MARGIN && e.clientX < r.x + r.w + AWAY_MARGIN && e.clientY > r.y - AWAY_MARGIN && e.clientY < r.y + r.h + AWAY_MARGIN
      if (inside) {
        armed.current = true
        clearTimeout(timer)
        timer = undefined
      } else if (armed.current && !timer) {
        timer = setTimeout(() => setStage((s) => (s === 'desktop' ? 'away' : s)), AWAY_AFTER_MS)
      }
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      clearTimeout(timer)
    }
  }, [stage, embedded])

  // Shut down: with the 3D scene, the display goes dark, the camera eases back and the lid closes, and then the laptop waits for a click
  // again; the desktop is reset (its windows closed, the title to come again). Without the scene: a black screen, then start-up again.
  useEffect(() => {
    if (stage !== 'off') return
    const t = setTimeout(
      () => {
        setTitleGone(false)
        setEntered(false)
        setHint(false)
        if (sceneGone) {
          setStage(NO_SCENE ? 'title' : 'boot') // with no room there is nothing to boot
          setCycle((c) => c + 1)
        } else setStage('closed')
      },
      sceneGone ? OFF_PLAIN_MS : OFF_MS,
    )
    return () => clearTimeout(t)
  }, [stage, sceneGone])

  const showTitle = stage === 'title' || (stage === 'desktop' && !titleGone)
  const laptopOpen = stage === 'opening' || stage === 'title' || stage === 'desktop' // you are at the laptop, the camera leaning in

  return (
    <Fragment key={cycle}>
      {/* the scene mounts at once (under the boot screen) so that it can prepare itself */}
      {!sceneGone && (
        <SceneBoundary onError={sceneFailed}>
          <Suspense fallback={null}>
            <Scene
              opening={laptopOpen}
              walking={stage === 'walk'}
              arrived={stage !== 'boot' && stage !== 'walk'}
              embedded={embedded}
              closing={stage === 'off'}
              onWalked={arrive}
              onStart={start}
              onOpened={toTitle}
            />
          </Suspense>
        </SceneBoundary>
      )}

      <WatchViewOptions />
      {(stage === 'boot' || stage === 'walk' || stage === 'closed' || stage === 'away') && <QuickLinks walking={stage === 'walk'} onSkipWalk={arrive} />}
      {stage === 'boot' && <BootScreen onComplete={afterBoot} />}
      {(stage === 'closed' || stage === 'away') && <StartHint onStart={start} away={stage === 'away'} />}
      {/* the title and the desktop live on the laptop's screen; the desktop stays mounted while you are away, so its windows are kept */}
      <LaptopFrame embedded={embedded} visible={stage === 'title' || stage === 'desktop' || stage === 'away' || (stage === 'opening' && entered)} interactive={stage === 'title' || stage === 'desktop'}>
        {showTitle && <TitleScreen onBegin={toDesktop} leaving={stage === 'desktop'} />}
        {entered && <Desktop onShutdown={toOff} />}
      </LaptopFrame>
      {hint && stage === 'desktop' && <p className="laptop-hint">Move the mouse away from the screen to go back to the desk</p>}
      {stage === 'off' && sceneGone && <div className="screen-off" />}
    </Fragment>
  )
}
