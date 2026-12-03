import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { apps, type AppId } from './apps'
import DockIcon from './DockIcon'

// Settings is not an app window: it only offers system actions in a small menu.
const settings = {
  icon: '/icons/settings.png',
  glyph: '⚙️',
  tile: 'linear-gradient(#a3a9b5,#4a4f59)',
}

/**
 * Auto-hiding dock. Hidden until the pointer reaches the bottom edge of the screen
 * (or keyboard focus enters it). On touch devices (no hover) it stays visible.
 * Clicking the Settings icon opens a small menu with Shut Down; click outside, press Esc or pick an item to close it.
 */
export default function Dock({
  running,
  onOpen,
  onShutdown,
}: {
  running: Set<AppId>
  onOpen: (id: AppId) => void
  onShutdown: () => void
}) {
  const [shown, setShown] = useState(false)
  const [menu, setMenu] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const slot = useRef<HTMLDivElement>(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  // while the menu is open, a press anywhere outside it closes it
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      if (!slot.current?.contains(e.target as Node)) setMenu(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [menu])

  const show = () => {
    clearTimeout(timer.current)
    setShown(true)
  }
  const hideSoon = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setShown(false), 350)
  }

  const onSlotBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
  }
  const onSlotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') setMenu(false)
  }

  return (
    <>
      {/* invisible strip along the bottom edge that reveals the dock */}
      <div className="dock-zone" onMouseEnter={show} onMouseLeave={hideSoon} />
      <nav
        className={`dock${shown || menu ? ' dock--shown' : ''}`}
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

        <span className="dock__sep" aria-hidden="true" />

        <div
          ref={slot}
          className={`dock__slot${menu ? ' dock__slot--menu' : ''}`}
          onBlur={onSlotBlur}
          onKeyDown={onSlotKey}
        >
          <button
            className="dock__item"
            aria-label="Settings"
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            <DockIcon app={settings} />
            <span className="dock__tip">Settings</span>
          </button>

          {menu && (
            <div className="dock__menu" role="menu" aria-label="Settings">
              <button
                className="dock__menu-item"
                role="menuitem"
                onClick={() => {
                  setMenu(false)
                  onShutdown()
                }}
              >
                <span aria-hidden="true">⏻</span> Shut Down
              </button>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}
