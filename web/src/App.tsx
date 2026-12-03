import { Fragment, lazy, Suspense, useCallback, useEffect, useState } from 'react'
import BootScreen from './boot/BootScreen'
import TitleScreen from './title/TitleScreen'
import Desktop from './desktop/Desktop'

// Three.js is large: start fetching it immediately (the opening scene needs it first).
const loadScene = () => import('./scene/Scene')
const Scene = lazy(loadScene)
void loadScene()

// 1. laptop opens -> 2. assets load on its screen -> 3. title, Enter -> 4. desktop + dock
// Shut Down (in the dock) -> 'off' for 2 s -> the sequence starts again from 2 (loading); the laptop does not reopen.
type Stage = 'opening' | 'boot' | 'title' | 'desktop' | 'off'

const OFF_MS = 2000

export default function App() {
  const [stage, setStage] = useState<Stage>('opening')
  const [titleGone, setTitleGone] = useState(false)
  const [sceneGone, setSceneGone] = useState(false)
  const [cycle, setCycle] = useState(0) // bumping this remounts everything with fresh state

  const toBoot = useCallback(() => setStage((s) => (s === 'opening' ? 'boot' : s)), [])
  const toTitle = useCallback(() => setStage('title'), [])
  const toDesktop = useCallback(() => setStage('desktop'), [])
  const toOff = useCallback(() => setStage('off'), [])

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

  // Screen stays black for a moment, then start-up runs again from the loading screen.
  useEffect(() => {
    if (stage !== 'off') return
    const t = setTimeout(() => {
      setTitleGone(false) // the 3D scene stays unmounted: only boot, title and desktop replay
      setStage('boot')
      setCycle((c) => c + 1)
    }, OFF_MS)
    return () => clearTimeout(t)
  }, [stage])

  const showTitle = stage === 'title' || (stage === 'desktop' && !titleGone)

  return (
    <Fragment key={cycle}>
      {!sceneGone && (
        <Suspense fallback={null}>
          <Scene opening onOpened={toBoot} />
        </Suspense>
      )}

      {stage === 'boot' && <BootScreen onComplete={toTitle} />}
      {showTitle && <TitleScreen onBegin={toDesktop} leaving={stage === 'desktop'} />}
      {stage === 'desktop' && <Desktop onShutdown={toOff} />}
      {stage === 'off' && <div className="screen-off" />}
    </Fragment>
  )
}
