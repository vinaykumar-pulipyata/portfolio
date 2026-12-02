import { useEffect, useRef, useState } from 'react'
import { apps, type AppId } from './apps'
import DockIcon from './DockIcon'

/**
 * Auto-hiding dock. Hidden until the pointer reaches the bottom edge of the screen
 * (or keyboard focus enters it). On touch devices (no hover) it stays visible.
 */
export default function Dock({
  running,
  onOpen,
}: {
  running: Set<AppId>
  onOpen: (id: AppId) => void
}) {
  const [shown, setShown] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const show = () => {
    clearTimeout(timer.current)
    setShown(true)
  }
  const hideSoon = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setShown(false), 350)
  }

  return (
    <>
      {/* invisible strip along the bottom edge that reveals the dock */}
      <div className="dock-zone" onMouseEnter={show} onMouseLeave={hideSoon} />
      <nav
        className={`dock${shown ? ' dock--shown' : ''}`}
        aria-label="Dock"
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={show}
        onBlur={hideSoon}
      >
        {apps.map((a) => (
          <button key={a.id} className="dock__item" onClick={() => onOpen(a.id)} aria-label={a.name}>
            <DockIcon app={a} />
            <span className="dock__tip">{a.name}</span>
            {running.has(a.id) && <span className="dock__dot" />}
          </button>
        ))}
      </nav>
    </>
  )
}
