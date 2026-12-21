import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { DESIGN } from './scene/screenFit'
import { quadToMatrix3d, screenQuad } from './scene/screenQuadStore'
import { useScreenRect, useWindowSize } from './useScreen'
import { ViewportContext } from './desktop/ViewportContext'
import './LaptopFrame.css'

/**
 * Puts the portfolio on the laptop's screen. The page is laid out at a fixed design size, and every frame it is warped
 * onto the four corners of the screen as the camera sees it, so it sits on the laptop whether the camera is leaning in
 * (where it can be used) or sitting back at the desk (where it is just the laptop's display, left on). The vw and vh
 * units it uses are redefined to the design size. `visible` fades it in and out; `interactive` lets it take the mouse.
 *
 * While it is `interactive` (the title and the desktop) the page is not warped at all: it is laid out at the design width and scaled
 * up or down to fill the whole window, edge to edge. The camera has leaned in until the 3D screen fills the window too, so the hand-off
 * between the two is a short fade, with no laptop, desk or room left to see around it. Back at the desk it is warped onto the screen again.
 */
export default function LaptopFrame({ embedded, visible, interactive, children }: { embedded: boolean; visible: boolean; interactive: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const rect = useScreenRect(embedded)
  const win = useWindowSize()
  const full = embedded && interactive // the page fills the window
  const fullScale = win.w / DESIGN.w // laid out DESIGN.w wide, then scaled to the window's width
  const fullH = win.h / fullScale // so its height is whatever the window's shape leaves

  // (a layout effect, so that when the page goes full window the old warp is cleared before the first frame of the expansion is drawn)
  useLayoutEffect(() => {
    if (!embedded || full) return
    let raf = 0
    let last = ''
    const frame = box.current
    const follow = () => {
      raf = requestAnimationFrame(follow)
      const el = box.current
      if (!el || !screenQuad.valid) return
      // only touch the page when the screen has actually moved: rewriting an unchanged transform makes the browser redo its layout and paint
      const m = quadToMatrix3d(screenQuad.corners, DESIGN.w, DESIGN.h)
      if (m !== last) {
        last = m
        el.style.transform = m
      }
    }
    follow()
    return () => {
      cancelAnimationFrame(raf)
      // The same <div> carries the full-screen page when the window gets too small for the laptop's screen. The transform above is written
      // by hand (React does not know it), so without this the full-screen page keeps the last warp onto the laptop's screen.
      if (frame) frame.style.transform = ''
    }
  }, [embedded, full])

  // while it only shows (the camera at the desk), the page goes behind the picture and the 3D screen becomes a window onto it
  const behind = embedded && !!rect && visible && !interactive
  useEffect(() => {
    screenQuad.hole = behind
    return () => {
      screenQuad.hole = false
    }
  }, [behind])

  if (!embedded || !rect) return <div className={`full-ui${visible ? '' : ' full-ui--hidden'}`}>{children}</div>
  return (
    <div
      ref={box}
      className={`laptop-ui${visible ? '' : ' laptop-ui--hidden'}${interactive ? '' : ' laptop-ui--still'}${full ? ' laptop-ui--full' : ''}`}
      style={{ width: DESIGN.w, height: full ? fullH : DESIGN.h, '--fs': fullScale, '--vw': `${DESIGN.w / 100}px`, '--vh': `${(full ? fullH : DESIGN.h) / 100}px` } as CSSProperties}
    >
      {/* `scale` is how much smaller the page is on screen when the camera is leaning in (dragging a window needs it) */}
      <ViewportContext.Provider value={{ w: DESIGN.w, h: full ? fullH : DESIGN.h, scale: full ? fullScale : rect.w / DESIGN.w }}>{children}</ViewportContext.Provider>
    </div>
  )
}
