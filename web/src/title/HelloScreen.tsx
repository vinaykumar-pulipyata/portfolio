import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HELLO_O, HELLO_STROKES } from './helloShape'
import './HelloScreen.css'

/** The flight, in order (ms): in from the bottom left corner of the screen, the two strokes of the hello, and off to the top right corner. */
const FLY_IN_MS = 650
const STROKE_1_MS = 500
const STROKE_2_MS = 2000
const FLY_OUT_MS = 600
const WRITTEN_MS = FLY_IN_MS + STROKE_1_MS + STROKE_2_MS
const FLIGHT_MS = WRITTEN_MS + FLY_OUT_MS
/** When the window in the o opens (ms): as the plane leaves, the hello being written. */
const OPEN_MS = WRITTEN_MS + 150
/** How long the hello is on screen before the view zooms into the o (ms): the plane has gone, the window has opened, and the world in it is looked at for a moment. */
const HOLD_MS = FLIGHT_MS + 650
const REDUCED_MS = 1400
/** How long the zoom into the o takes (ms), and how long the hello is kept for in all (a little longer, so that it is never taken away before it has finished). */
const ZOOM_MS = 1500
export const LEAVE_MS = 1600
/** The o in the hello's own 638 x 200 box: its middle, and the half-width and half-height of the window in it (the loop's own, less half the line). */
const O = { x: 540, y: 143, w: 638, h: 200, rx: 33.2, ry: 41.4 }
/** The black that covers everything but the window is a rectangle this much bigger than the hello, so that it covers the screen however far the view zooms out or in. */
const BIG = 12000
/** Where the first stroke begins and where the last one ends, and the way each is heading there (units of the hello's box). */
const FIRST = { x: 8.69214, y: 166.553, hx: 27.5, hy: -15.3 }
const LAST = { x: 630.047, y: 96.7186, hx: 7.35, hy: -17.98 }

const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeIn = (t: number) => t ** 3
const clamp = (x: number) => Math.min(1, Math.max(0, x))

/**
 * The greeting: "hello" in white ink on black, written in one flight. A small plane comes in from the bottom left corner of the screen, writes the word (two
 * strokes, one line at one weight), and flies off to the top right corner, leaving its thin track behind it. When it is written, a window opens in the o, and in
 * it is the portfolio's own world (the title screen, with its name, on the sky), very small. Then the view zooms into the o: the world grows with it, until it
 * fills the screen and the ring of the o is far outside it. `onDone` asks for that (Enter, a click or a tap asks too); `leaving` is then true while it zooms,
 * and `onGone` follows.
 *
 * The world is the title screen itself, beneath this, seen through the hole in a black cover; HelloScreen tells it how large to be through three variables on
 * the page (--world-k, --world-x, --world-y: see TitleScreen.css). The drawing is done here, a frame at a time, so that one plane can fly the whole of it.
 */
export default function HelloScreen({ leaving, onDone, onGone }: { leaving: boolean; onDone: () => void; onGone: () => void }) {
  const done = useRef(false)
  const root = useRef<HTMLElement>(null)
  const mark = useRef<SVGSVGElement>(null)
  const flyIn = useRef<SVGPathElement>(null)
  const flyOut = useRef<SVGPathElement>(null)
  const stroke1 = useRef<SVGPathElement>(null)
  const stroke2 = useRef<SVGPathElement>(null)
  const plane = useRef<SVGGElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const finish = () => {
      if (done.current) return
      done.current = true
      onDone()
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(finish, reduced ? REDUCED_MS : HOLD_MS)
    const opening = setTimeout(() => setOpen(true), reduced ? 0 : OPEN_MS)
    const onKey = (e: KeyboardEvent) => e.key === 'Enter' && !e.repeat && finish()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      clearTimeout(opening)
      window.removeEventListener('keydown', onKey)
    }
    // onDone is stable for the life of the greeting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Where the o is on the screen and how big the page is, in the page's own pixels (not the screen's: the whole page may be scaled to fit a window).
  const measure = () => {
    const el = root.current
    const svg = mark.current
    if (!el || !svg) return null
    const f = el.getBoundingClientRect().width / el.clientWidth || 1
    const s = svg.getBoundingClientRect().width / f / O.w // pixels to a unit of the hello
    const W = el.clientWidth
    const H = el.clientHeight
    return { s, W, H, x: W / 2 + (O.x - O.w / 2) * s, y: H / 2 + (O.y - O.h / 2) * s }
  }

  // The two tracks of the flight: from the bottom left corner of the screen to where the hello begins, and from where it ends to the top right corner (the right edge, 40% down, on a phone). They are
  // drawn in the hello's own units, so where the corners are in them depends on how large the hello is on this screen.
  const shape = () => {
    const m = measure()
    if (!m || !flyIn.current || !flyOut.current) return
    const ux = (X: number) => O.w / 2 + (X - m.W / 2) / m.s
    const uy = (Y: number) => O.h / 2 + (Y - m.H / 2) / m.s
    const a = { x: ux(-0.05 * m.W), y: uy(1.05 * m.H) } // a little past the corners, so that the plane comes from outside the screen
    const narrow = window.innerWidth < 900 // the same width as the CSS (HelloScreen.css) calls a phone; the page's own width can be scaled. On a phone it rises smoothly out through the right edge, 40% down; on a wide screen it climbs to the top right corner
    const b = narrow ? { x: ux(1.03 * m.W), y: uy(0.39 * m.H) } : { x: ux(1.05 * m.W), y: uy(-0.05 * m.H) }
    // in: it leaves the corner flat, and comes up into the first stroke along the way that stroke is going
    flyIn.current.setAttribute('d', `M${a.x} ${a.y}C${a.x + (FIRST.x - a.x) * 0.42} ${a.y + (FIRST.y - a.y) * 0.06} ${FIRST.x - FIRST.hx * 20} ${FIRST.y - FIRST.hy * 20} ${FIRST.x} ${FIRST.y}`)
    // out: it goes on the way the last stroke is going, and bends away to the corner
    if (narrow) {
      // a phone: one smooth, gently flattening rise from the end of the o, out through the right edge (no hump: the last stroke's own heading is steeper than that)
      const dx = b.x - LAST.x
      const dy = LAST.y - b.y
      flyOut.current.setAttribute('d', `M${LAST.x} ${LAST.y}C${LAST.x + dx * 0.28} ${LAST.y - dy * 0.55} ${b.x - dx * 0.3} ${b.y + dy * 0.1} ${b.x} ${b.y}`)
      return
    }
    flyOut.current.setAttribute('d', `M${LAST.x} ${LAST.y}C${LAST.x + LAST.hx * 25} ${LAST.y + LAST.hy * 25} ${b.x - (b.x - LAST.x) * 0.3} ${b.y - (b.y - LAST.y) * 0.05} ${b.x} ${b.y}`)
  }
  useLayoutEffect(() => {
    shape()
    window.addEventListener('resize', shape)
    return () => window.removeEventListener('resize', shape)
  }, [])

  // The flight: each of the four lines is drawn in its turn, and the plane is at the end of the one that is being drawn.
  useEffect(() => {
    const lines = [
      { el: flyIn.current, ms: FLY_IN_MS, ease: easeOut },
      { el: stroke1.current, ms: STROKE_1_MS, ease: easeInOut },
      { el: stroke2.current, ms: STROKE_2_MS, ease: easeInOut },
      { el: flyOut.current, ms: FLY_OUT_MS, ease: easeIn },
    ]
    const pl = plane.current
    if (leaving || !pl || lines.some((l) => !l.el)) {
      // zooming already (it was skipped), or nothing to draw on: the word is as it should be, the plane is not there
      stroke1.current?.style.setProperty('stroke-dashoffset', '0')
      stroke2.current?.style.setProperty('stroke-dashoffset', '0')
      if (pl) pl.style.opacity = '0'
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stroke1.current?.style.setProperty('stroke-dashoffset', '0')
      stroke2.current?.style.setProperty('stroke-dashoffset', '0')
      pl.style.opacity = '0'
      return
    }
    const t0 = performance.now()
    let raf = 0
    const frame = (now: number) => {
      const elapsed = now - t0
      let start = 0
      let head = lines[0]
      let headP = 0
      for (const l of lines) {
        const p = clamp((elapsed - start) / l.ms)
        const eased = l.ease(p)
        l.el!.style.strokeDashoffset = String(1 - eased)
        if (elapsed >= start) {
          head = l
          headP = eased
        }
        start += l.ms
      }
      // the plane, at the end of the line that is being drawn, turned the way it is going
      const el = head.el!
      const len = el.getTotalLength()
      const at = headP * len
      const p0 = el.getPointAtLength(Math.max(0, at - 3))
      const p1 = el.getPointAtLength(Math.min(len, at + 3))
      const p = el.getPointAtLength(at)
      const angle = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI
      pl.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`)
      pl.style.opacity = elapsed > 0 && elapsed < FLIGHT_MS + 120 ? '1' : '0'
      if (elapsed < FLIGHT_MS + 120) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [leaving])

  // The world's size: while the window is small the world is as large as it takes to fill it (it grows with the zoom), and then, once it is the size of the
  // screen, it stays so and the window goes on growing until the screen is inside it.
  const setWorld = (z: number, m = measure()) => {
    if (!m) return
    // the world is scaled about the o, which is not in the middle of the screen (on a phone it is near the right edge): its short side, the one nearest
    // an edge of the screen, must still reach out as far as the window does, or part of the window (its right half there) has no world in it and stays black
    const k = Math.min(1, z * 1.02 * Math.max((O.rx * m.s) / Math.min(m.x, m.W - m.x), (O.ry * m.s) / Math.min(m.y, m.H - m.y)))
    const st = document.documentElement.style
    st.setProperty('--world-k', k.toFixed(4))
    st.setProperty('--world-x', `${m.x.toFixed(1)}px`)
    st.setProperty('--world-y', `${m.y.toFixed(1)}px`)
  }
  useEffect(() => {
    setWorld(1)
    const on = () => !done.current && setWorld(1)
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('resize', on)
      const st = document.documentElement.style
      for (const v of ['--world-k', '--world-x', '--world-y']) st.removeProperty(v)
    }
  }, [])

  // The zoom into the o. It is drawn by moving the SVG's own view (its viewBox) toward the middle of the o, a frame at a time, and not by scaling a picture of it
  // with CSS: the ring is then redrawn sharp at every size, however far in. The zoom factor grows as a power (the same fraction of the view is gone every moment,
  // which is how a zoom is seen to move steadily), eased in and out at its ends, and it goes on until the window is wide enough to hold the whole screen.
  useEffect(() => {
    if (!leaving) return
    const end = setTimeout(onGone, LEAVE_MS)
    let raf = 0
    const el = root.current
    const svg = mark.current
    const m = measure()
    if (!m || !el || !svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setWorld(1e6) // the world at its full size, at once; the hello fades (HelloScreen.css)
    } else {
      // the zoom at which the window, which is an ellipse, holds the screen's farthest corner from the o
      const zEnd = 1.15 * Math.hypot(Math.max(m.x, m.W - m.x) / (O.rx * m.s), Math.max(m.y, m.H - m.y) / (O.ry * m.s))
      const t0 = performance.now()
      const frame = (now: number) => {
        const t = Math.min(1, (now - t0) / ZOOM_MS)
        const e = easeInOut(t)
        const z = Math.exp(Math.log(zEnd) * e)
        // the view is the part of the hello that is left, with the o's middle kept where it was on screen
        svg.setAttribute('viewBox', `${O.x - O.x / z} ${O.y - O.y / z} ${O.w / z} ${O.h / z}`)
        setWorld(z, m)
        const f = clamp((t - 0.78) / 0.22)
        el.style.opacity = String(1 - f * f * (3 - 2 * f))
        if (t < 1) raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }
    return () => {
      clearTimeout(end)
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, onGone])

  return (
    <main ref={root} className={`hello${leaving ? ' hello--leaving' : ''}${open || leaving ? ' hello--open' : ''}`} onClick={() => onDone()} aria-label="hello" aria-hidden={leaving}>
      <svg ref={mark} className="hello__mark" viewBox="0 0 638 200" role="img" aria-label="hello">
        <defs>
          <mask id="hello-window" maskUnits="userSpaceOnUse" x={-BIG} y={-BIG} width={2 * BIG} height={2 * BIG}>
            <rect x={-BIG} y={-BIG} width={2 * BIG} height={2 * BIG} fill="#fff" />
            <path className="hello__window" d={HELLO_O} fill="#000" />
          </mask>
        </defs>
        {/* the black: everywhere but in the o, once the window is open */}
        <rect x={-BIG} y={-BIG} width={2 * BIG} height={2 * BIG} fill="#000" mask="url(#hello-window)" />
        {/* the plane's track in and out (thin), and the word (the stroke is as thick as the pen: it is drawn by the plane too) */}
        <path ref={flyIn} className="hello__track" pathLength={1} />
        <path ref={flyOut} className="hello__track" pathLength={1} />
        <path ref={stroke1} className="hello__stroke" d={HELLO_STROKES[0]} pathLength={1} />
        <path ref={stroke2} className="hello__stroke" d={HELLO_STROKES[1]} pathLength={1} />
        {/* the plane: pointing along +x, and put at the end of the line being drawn, and turned the way it goes (by the flight above) */}
        <g ref={plane} className="hello__plane" style={{ opacity: 0 }}>
          <path d="M46 0L-34 -27L-15 0L-34 27Z" />
        </g>
      </svg>
    </main>
  )
}