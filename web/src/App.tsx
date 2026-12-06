import { Component, Fragment, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import BootScreen from './boot/BootScreen'
import { markDone, markFailed } from './boot/loading'
import { iconUrls, preloadImages } from './boot/preload'
import TitleScreen from './title/TitleScreen'
import Desktop from './desktop/Desktop'
import StartHint from './scene/ui/StartHint'

// Three.js is large, so it is fetched as its own chunk. The fetch starts the moment the page loads and
// is one of the real steps the boot screen waits for, together with the desk's icons.
const loadScene = () => import('./scene/Scene')
const Scene = lazy(loadScene)
loadScene().then(
  () => markDone('three'),
  () => markFailed('three'),
)
preloadImages(iconUrls()).then(
  () => markDone('icons'),
  () => markFailed('icons'),
)

// 1. boot: the page prepares the 3D scene (the boot lines are real steps), hidden underneath
// 2. the closed laptop waits for a click
// 3. the laptop opens
// 4. title, Enter
// 5. desktop + dock
// Shut Down (in the dock) -> 'off' for 2 s -> boot again, then straight to the title (the laptop does not reopen).
type Stage = 'boot' | 'closed' | 'opening' | 'title' | 'desktop' | 'off'

const OFF_MS = 2000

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
  const [stage, setStage] = useState<Stage>('boot')
  const [restarted, setRestarted] = useState(false) // true after a shutdown: no laptop the second time
  const [titleGone, setTitleGone] = useState(false)
  const [sceneGone, setSceneGone] = useState(false)
  const [cycle, setCycle] = useState(0) // bumping this remounts everything with fresh state

  // after boot: the closed laptop, unless it is not there (restart, or the 3D scene could not start)
  const afterBoot = useCallback(() => setStage(restarted || sceneGone ? 'title' : 'closed'), [restarted, sceneGone])
  const start = useCallback(() => setStage((s) => (s === 'closed' ? 'opening' : s)), [])
  const toTitle = useCallback(() => setStage((s) => (s === 'opening' ? 'title' : s)), [])
  const toDesktop = useCallback(() => setStage('desktop'), [])
  const toOff = useCallback(() => setStage('off'), [])
  const sceneFailed = useCallback(() => {
    setSceneGone(true)
    setStage((s) => (s === 'boot' || s === 'closed' || s === 'opening' ? 'title' : s))
  }, [])

  // After Enter: let the title fade out, then drop the 3D scene to free the GPU.
  useEffect(() => {
    if (stage !== 'desktop') return
    const a = setTimeout(() => setTitleGone(true), 600)
    const b = setTimeout(() => setSceneGone(true), 900)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [stage])

  // Screen stays black for a moment, then start-up runs again from the boot screen.
  useEffect(() => {
    if (stage !== 'off') return
    const t = setTimeout(() => {
      setRestarted(true)
      setTitleGone(false) // the 3D scene stays unmounted: only boot, title and desktop replay
      setStage('boot')
      setCycle((c) => c + 1)
    }, OFF_MS)
    return () => clearTimeout(t)
  }, [stage])

  const showTitle = stage === 'title' || (stage === 'desktop' && !titleGone)
  const laptopOpen = stage === 'opening' || stage === 'title' || stage === 'desktop'

  return (
    <Fragment key={cycle}>
      {/* the scene mounts at once (under the boot screen) so that it can prepare itself */}
      {!sceneGone && (
        <SceneBoundary onError={sceneFailed}>
          <Suspense fallback={null}>
            <Scene opening={laptopOpen} onStart={start} onOpened={toTitle} />
          </Suspense>
        </SceneBoundary>
      )}

      {stage === 'boot' && <BootScreen onComplete={afterBoot} />}
      {stage === 'closed' && <StartHint onStart={start} />}
      {showTitle && <TitleScreen onBegin={toDesktop} leaving={stage === 'desktop'} />}
      {stage === 'desktop' && <Desktop onShutdown={toOff} />}
      {stage === 'off' && <div className="screen-off" />}
    </Fragment>
  )
}
