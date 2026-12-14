import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { apps, SETTINGS_ICON, type AppId } from './apps'
import DockIcon from './DockIcon'

// Settings is not an app window: it only offers system actions in a small menu.
const settings = {
  icon: SETTINGS_ICON,
  glyph: '⚙️',
  tile: 'linear-gradient(#a3a9b5,#4a4f59)',
}

/**
 * The dock: always visible along the bottom of the screen.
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
  const [menu, setMenu] = useState(false)
  const slot = useRef<HTMLDivElement>(null)

  // while the menu is open, a press anywhere outside it closes it
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      if (!slot.current?.contains(e.target as Node)) setMenu(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [menu])

  const onSlotBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
  }
  const onSlotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') setMenu(false)
  }

  return (
    <nav className="dock" aria-label="Dock">
      {apps.map((a) => (
        <button key={a.id} className="dock__item" data-app={a.id} onClick={() => onOpen(a.id)} aria-label={a.name}>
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
  )
}
