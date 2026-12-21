import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { markDone, markFailed } from './boot/loading'
import TitleScreen, { ZOOM_MS } from './title/TitleScreen'
import HelloScreen from './title/HelloScreen'
import Site from './site/Site'
import { kits } from './site/portraits'
import StartHint from './scene/ui/StartHint'
import WatchViewOptions from './watch/WatchViewOptions'
import LaptopFrame from './LaptopFrame'
import { useEmbedded } from './useScreen'
import { canEmbed as canEmbedAt } from './scene/screenFit'

// Three.js is large, so it is fetched as its own chunk. Nothing of it is touched until the cover is on screen and has settled (see `sceneMounted`): fetching it
// runs its code, and building the room blocks the page for a second or more, and either would stop the hello being written, or the zoom into the name, dead.
const loadScene = () => import('./scene/Scene')
const Scene = lazy(loadScene)

// A window too small for the laptop's screen (a phone, a portrait tablet) shows the portfolio full screen, so the 3D room would only
// cost download, GPU time and battery. It is decided once, when the page loads: such a window never fetches or builds the scene.
// If the window later grows (a rotation to landscape, a bigger window) the page stays full screen; a reload brings the room back.
// (`?noscene` on the address asks for the same, to look at the page without the room: it is much quicker where WebGL is drawn in software)
const NO_SCENE = !canEmbedAt(window.innerWidth, window.innerHeight) || new URLSearchParams(window.location.search).has('noscene')
// There is no loading screen: the page opens on the hello, at once, and everything else is prepared behind it.
// 1. hello: the greeting, written on the sky, full window; meanwhile the cover's portraits are fetched
// 2. title: the view zooms from the hello into the name; after a hold it carries on by itself (no Enter), the portrait slides in
// 3. desktop: the scrolling portfolio, full window; a few seconds after it has settled, when the page is idle, the 3D room is fetched and built behind it
//    (the laptop opens where nobody sees it)
// "Desk mode" (in the top bar, once the scene is ready) -> 'away': the camera eases back to the desk, the laptop stays open. Click it to return.
type Stage = 'closed' | 'opening' | 'hello' | 'title' | 'desktop' | 'away'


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
  const [stage, setStage] = useState<Stage>('hello')
  const [titleGone, setTitleGone] = useState(false)
  const [sceneGone, setSceneGone] = useState(NO_SCENE)
  const [entered, setEntered] = useState(false) // the desktop has been reached at least once (it stays mounted from then on, so its windows are kept)
  // Building the scene blocks the page for a while (geometry, textures, the studio's lighting). It waits until the cover is on screen and has settled: nothing
  // is moving then that it could stop, and it is the one moment that the visitor is only looking.
  const [sceneMounted, setSceneMounted] = useState(false)
  const [sceneReady, setSceneReady] = useState(false) // the laptop has opened and the camera is at its screen: Desk mode has somewhere to go
  useEffect(() => {
    if (NO_SCENE || stage !== 'desktop' || sceneMounted) return
    // the code first (it runs as it arrives), then the room itself, in a moment when the page has nothing to do (or at the latest after 6 s more)
    const fetchIt = setTimeout(
      () =>
        loadScene().then(
          () => markDone('three'),
          () => markFailed('three'),
        ),
      1500,
    )
    let idle = 0
    const build = setTimeout(() => {
      const run = () => setSceneMounted(true)
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(run, { timeout: 6000 })
      else run()
    }, 4500)
    return () => {
      clearTimeout(fetchIt)
      clearTimeout(build)
      if (idle && 'cancelIdleCallback' in window) window.cancelIdleCallback(idle)
    }
  }, [stage, sceneMounted])
  // the cover's portraits are fetched and decoded while the hello is written, so they are there to be seen the moment the name moves
  useEffect(() => {
    for (const k of [kits.white.hero, kits.black.hero]) {
      const i = new Image()
      i.src = k.src
      void i.decode?.().catch(() => {})
    }
  }, [])
  const canEmbed = useEmbedded()
  const embedded = canEmbed && !sceneGone // the portfolio goes inside the laptop's screen (otherwise full screen)

  const deskMode = useCallback(() => setStage((s) => (s === 'desktop' ? 'away' : s)), [])
  const start = useCallback(() => setStage((s) => (s === 'closed' || s === 'away' ? 'opening' : s)), [])
  const afterOpen = useCallback(() => {
    setSceneReady(true)
    setStage((s) => (s === 'opening' ? (entered ? 'desktop' : 'hello') : s))
  }, [entered])
  // The title is built beneath the hello once the first strokes are down (its sky is a WebGL canvas with a shader to compile, which must not happen on the
  // first frames of the zoom), and waits there, hidden, until the zoom begins.
  const [titleReady, setTitleReady] = useState(false)
  useEffect(() => {
    if (stage !== 'hello' || titleReady) return
    const t = setTimeout(() => setTitleReady(true), 700)
    return () => clearTimeout(t)
  }, [stage, titleReady])
  // The cover (the whole page) is built beneath the title once the hello has gone, while the title is held and nothing on screen is moving; building it
  // takes a good part of a second, and in the middle of the slide it would stop the portrait dead.
  const [siteReady, setSiteReady] = useState(false)
  useEffect(() => {
    if (stage !== 'title' || siteReady) return
    const t = setTimeout(() => setSiteReady(true), 1900)
    return () => clearTimeout(t)
  }, [stage, siteReady])
  const [viaHello, setViaHello] = useState(false) // the title was reached through the hello: it stays so (helloOut below is only for as long as the hello is still zooming)
  const [helloOut, setHelloOut] = useState(false) // the hello is zooming into its o, over the title that is there beneath it
  const toTitle = useCallback(() => {
    setStage((s) => (s === 'hello' ? 'title' : s))
    setHelloOut(true)
    setViaHello(true)
  }, [])
  const helloGone = useCallback(() => setHelloOut(false), [])
  const toDesktop = useCallback(() => {
    setEntered(true)
    setStage('desktop')
  }, [])
  const sceneFailed = useCallback(() => {
    setSceneGone(true)
    setStage((s) => (s === 'closed' || s === 'opening' ? 'hello' : s === 'away' ? 'desktop' : s))
  }, [])

  // After the title's two seconds: let it fade out.
  useEffect(() => {
    if (stage !== 'desktop') return
    const a = setTimeout(() => setTitleGone(true), ZOOM_MS + 200)
    return () => clearTimeout(a)
  }, [stage])

  const showTitle = stage === 'title' || (stage === 'hello' && titleReady) || (stage === 'desktop' && !titleGone)
  const laptopOpen = stage === 'opening' || stage === 'hello' || stage === 'title' || stage === 'desktop' // you are at the laptop, the camera leaning in

  return (
    <>
      {/* the scene is built in the background once the hello is done; the page covers the whole window until Desk mode */}
      {!sceneGone && sceneMounted && (
        <SceneBoundary onError={sceneFailed}>
          <Suspense fallback={null}>
            <Scene
              opening={laptopOpen}
              closing={false}
              onStart={start}
              onOpened={afterOpen}
            />
          </Suspense>
        </SceneBoundary>
      )}

      <WatchViewOptions />
      {(stage === 'closed' || stage === 'away') && <StartHint onStart={start} away={stage === 'away'} />}
      {/* the title and the desktop live on the laptop's screen; the desktop stays mounted while you are away, so its windows are kept */}
      <LaptopFrame embedded={embedded} visible={stage === 'hello' || stage === 'title' || stage === 'desktop' || stage === 'away' || (stage === 'opening' && entered)} interactive={stage === 'hello' || stage === 'title' || stage === 'desktop'}>
        {(stage === 'hello' || helloOut) && <HelloScreen leaving={stage !== 'hello'} onDone={toTitle} onGone={helloGone} />}
        {showTitle && <TitleScreen onBegin={toDesktop} leaving={stage === 'desktop'} fromHello={viaHello} waiting={stage === 'hello'} />}
        {(entered || siteReady) && <Site onDeskMode={embedded && sceneReady ? deskMode : undefined} />}
      </LaptopFrame>
    </>
  )
}
