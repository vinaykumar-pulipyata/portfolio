import { useEffect, useMemo } from 'react'
import { apps, type AppId } from './apps'
import { useWindows } from './useWindows'
import MenuBar from './MenuBar'
import Dock from './Dock'
import Window from './Window'
import { DesktopContext } from './DesktopContext'
import './desktop.css'

export default function Desktop() {
  const [state, dispatch] = useWindows()
  const wins = Object.values(state.wins)

  const running = useMemo(() => new Set<AppId>(wins.map((w) => w.id)), [wins])

  const open = (id: AppId) =>
    dispatch({ type: 'open', id, vw: window.innerWidth, vh: window.innerHeight })

  // Once the desktop has settled, open About slowly, like an app launching on its own.
  useEffect(() => {
    const t = setTimeout(
      () =>
        dispatch({ type: 'open', id: 'about', vw: window.innerWidth, vh: window.innerHeight, slow: true }),
      900,
    )
    return () => clearTimeout(t)
  }, [dispatch])

  const close = (id: AppId) => dispatch({ type: 'close', id })

  return (
    <DesktopContext.Provider value={{ open, close }}>
    <div className="desktop">
      <MenuBar />
      <main className="desktop__area">
        {apps.map((a) => {
          const w = state.wins[a.id]
          return w ? <Window key={a.id} win={w} dispatch={dispatch} /> : null
        })}
      </main>
      <Dock running={running} onOpen={open} />
    </div>
    </DesktopContext.Provider>
  )
}
