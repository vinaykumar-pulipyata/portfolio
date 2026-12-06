import { useViewport } from './ViewportContext'
import { useRef, type Dispatch, type PointerEvent } from 'react'
import { appById } from './apps'
import { MENU_H, type WinState } from './useWindows'
import { AppContent } from './AppContent'

type Props = {
  win: WinState
  dispatch: Dispatch<
    | { type: 'focus' | 'close' | 'minimize' | 'zoom'; id: WinState['id'] }
    | { type: 'move'; id: WinState['id']; x: number; y: number }
  >
}

const isMobile = () => window.matchMedia('(max-width: 700px)').matches

export default function Window({ win, dispatch }: Props) {
  const app = appById(win.id)
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const vp = useViewport()

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dispatch({ type: 'focus', id: win.id })
    if ((e.target as HTMLElement).closest('button') || win.zoomed || isMobile()) return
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
      className={`win${win.slow ? ' win--slow' : ''}${win.minimized ? ' win--min' : ''}${win.zoomed ? ' win--zoom' : ''}${app.dark ? ' win--dark' : ''}`}
      style={style}
      aria-label={app.title}
      aria-hidden={win.minimized}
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
          <button className="light light--close" aria-label="Close" onClick={() => dispatch({ type: 'close', id: win.id })} />
          <button className="light light--min" aria-label="Minimize" onClick={() => dispatch({ type: 'minimize', id: win.id })} />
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
