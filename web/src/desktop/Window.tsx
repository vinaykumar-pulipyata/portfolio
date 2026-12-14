import { useViewport } from './ViewportContext'
import { useEffect, useRef, type Dispatch, type FocusEvent, type PointerEvent } from 'react'
import { appById } from './apps'
import { MENU_H, type WinState } from './useWindows'
import { AppContent } from './AppContent'

type Props = {
  win: WinState
  dispatch: Dispatch<
    | { type: 'focus' | 'close' | 'minimize' | 'zoom'; id: WinState['id'] }
    | { type: 'move'; id: WinState['id']; x: number; y: number }
  >
  /** Counts up each time the user opens or restores this window; the window then takes keyboard focus (undefined: not asked to). */
  focusRequest?: number
  /** The window was closed or minimized from the keyboard or the mouse while it held focus: put focus somewhere sensible. */
  onFocusOut: (id: WinState['id'], kind: 'close' | 'minimize') => void
}

export default function Window({ win, dispatch, focusRequest, onFocusOut }: Props) {
  const app = appById(win.id)
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const vp = useViewport()
  const root = useRef<HTMLElement>(null)
  const lastInside = useRef<HTMLElement | null>(null) // the last thing focused in the window's body: a restore goes back to it

  // The user opened or restored this window: take focus (the window itself, or what had focus in it before it was minimized).
  // Not for the automatic first opening of About (no request), and not when something inside already holds focus (the terminal's input).
  useEffect(() => {
    const el = root.current
    if (!focusRequest || !el || el.contains(document.activeElement)) return
    const before = lastInside.current
    const target = before && before.isConnected && el.contains(before) ? before : el
    target.focus({ preventScroll: true })
  }, [focusRequest])

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const t = e.target
    if (t instanceof HTMLElement && t.closest('.win__body')) lastInside.current = t
  }

  /** Close or minimize; if the window held focus (a keyboard user, or a click on its button), hand it on. */
  const leave = (kind: 'close' | 'minimize') => {
    const held = !!root.current?.contains(document.activeElement)
    dispatch({ type: kind, id: win.id })
    if (held) onFocusOut(win.id, kind)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dispatch({ type: 'focus', id: win.id })
    if ((e.target as HTMLElement).closest('button') || win.zoomed || root.current?.closest('.full-ui')) return // full-screen mode (the same wrapper the CSS keys on): no dragging
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: win.x, y: win.y }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    // keep the title bar reachable
    // the page can be scaled down (on the laptop's screen), so a pointer move of 1 px is more than 1 px of page
    const x = Math.min(vp.w - 120, Math.max(120 - (win.w ?? app.size.w), d.x + (e.clientX - d.px) / vp.scale))
    const y = Math.min(vp.h - 40, Math.max(MENU_H, d.y + (e.clientY - d.py) / vp.scale))
    dispatch({ type: 'move', id: win.id, x, y })
  }
  const onUp = () => {
    drag.current = null
  }

  const style = win.zoomed
    ? { zIndex: win.z }
    : {
        zIndex: win.z,
        left: win.x,
        top: win.y,
        width: win.w ?? app.size.w,
        ...(app.fit
          ? { maxHeight: 'calc(100vh - 28px - 100px)' } // grow with content, stay above the dock
          : { height: win.h ?? app.size.h }),
      }

  return (
    <section
      ref={root}
      className={`win${win.slow ? ' win--slow' : ''}${win.minimized ? ' win--min' : ''}${win.zoomed ? ' win--zoom' : ''}${app.dark ? ' win--dark' : ''}`}
      style={style}
      aria-label={app.title}
      aria-hidden={win.minimized}
      inert={win.minimized} // a minimized window is only hidden by CSS: inert also takes its controls out of the tab order
      tabIndex={-1} // so the window can take focus when it opens (not reachable with Tab itself)
      onFocus={onFocus}
      onPointerDown={() => dispatch({ type: 'focus', id: win.id })}
    >
      <div
        className="win__bar"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => dispatch({ type: 'zoom', id: win.id })}
      >
        <div className="win__lights">
          <button className="light light--close" aria-label="Close" onClick={() => leave('close')} />
          <button className="light light--min" aria-label="Minimize" onClick={() => leave('minimize')} />
          <button className="light light--zoom" aria-label="Zoom" onClick={() => dispatch({ type: 'zoom', id: win.id })} />
        </div>
        <span className="win__title">{app.title}</span>
      </div>
      <div className="win__body">
        <AppContent id={win.id} />
      </div>
    </section>
  )
}
