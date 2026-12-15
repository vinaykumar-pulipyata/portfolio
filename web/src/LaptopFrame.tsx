import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { DESIGN } from './scene/screenFit'
import { quadToMatrix3d, screenQuad } from './scene/screenQuadStore'
import { useScreenRect } from './useScreen'
import { ViewportContext } from './desktop/ViewportContext'
import './LaptopFrame.css'

/**
 * Puts the portfolio on the laptop's screen. The page is laid out at a fixed design size, and every frame it is warped
 * onto the four corners of the screen as the camera sees it, so it sits on the laptop whether the camera is leaning in
 * (where it can be used) or sitting back at the desk (where it is just the laptop's display, left on). The vw and vh
 * units it uses are redefined to the design size. `visible` fades it in and out; `interactive` lets it take the mouse.
 */
export default function LaptopFrame({ embedded, visible, interactive, children }: { embedded: boolean; visible: boolean; interactive: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const rect = useScreenRect(embedded)

  useEffect(() => {
    if (!embedded) return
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
  }, [embedded])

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
      className={`laptop-ui${visible ? '' : ' laptop-ui--hidden'}${interactive ? '' : ' laptop-ui--still'}`}
      style={{ width: DESIGN.w, height: DESIGN.h, '--vw': `${DESIGN.w / 100}px`, '--vh': `${DESIGN.h / 100}px` } as CSSProperties}
    >
      {/* `scale` is how much smaller the page is on screen when the camera is leaning in (dragging a window needs it) */}
      <ViewportContext.Provider value={{ w: DESIGN.w, h: DESIGN.h, scale: rect.w / DESIGN.w }}>{children}</ViewportContext.Provider>
    </div>
  )
}
