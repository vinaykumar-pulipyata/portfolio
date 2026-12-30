import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { profile } from '../../config/profile'
import { onScroll } from '../scroll'

/** What the card shows for one stop. `id` is stable (company + period), so the card never mixes one job's logo with another's designation. */
export interface BadgeData {
  id: string
  company: string
  logo?: string
  accent: string
  /** CSS variables for a card with its own colours. */
  theme?: Record<string, string>
  /** The company's own logo-and-name picture, shown in place of the small logo and the heading. */
  wordmark?: string
  /** When the company was joined and when it was last worked for: one range for the whole company, not for the project. */
  period: string
}

// The pendulum: the card hangs from a pivot at the top of its column, always in place. Its angle follows θ'' = -ω0²·sinθ - c·θ' + F·sin(ω0·t): a slow, gentle drive keeps
// it swinging a few degrees at all times, and the scroll and a change of company add a small kick. Only drawn while the section is on screen.
const W0 = 2.7 // natural frequency, rad/s (a period of about 2.3 s)
const DAMP = 1.5
const DRIVE = 0.14 // the idle swing's push: about 2 degrees either way
const MAX = 0.5 // rad
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/**
 * The employee ID card, hanging from a lanyard. `target` is the stop in view: the same company only changes the designation, period and project on the card;
 * a new company changes the card's whole face. The card always hangs in place; `inView` is whether the section is on screen (it only swings while it is).
 */
export default function Badge({ target, inView }: { target: BadgeData; inView: boolean }) {
  const [shown, setShown] = useState(target) // what is printed on the card now (swapped in mid-transition, as one piece)
  const rig = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const info = useRef<HTMLDivElement>(null)
  const rule = useRef<HTMLSpanElement>(null)
  const latest = useRef(target)
  useEffect(() => {
    latest.current = target
  })
  const inner = useRef<HTMLDivElement>(null)
  const pull = useRef<HTMLDivElement>(null)
  const cord = useRef<SVGPathElement>(null)
  const p = useRef({ x: 0, y: 0 }) // how far the card is pulled out of the reel by a hand (in the card's own, unscaled px)
  const base = useRef({ y: 0 }) // how far the cord has come out so far to keep the card in view as the page is scrolled
  const drag = useRef<{ id: number; x0: number; y0: number; k: number } | null>(null)
  const sim = useRef({ th: 0, om: 0, out: true, t: 0, drag: false }) // out: the section is off screen, nothing is drawn
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  /** The pulled-out card and the cord from the reel to its ring. */
  const draw = () => {
    const y = p.current.y + base.current.y
    if (pull.current) pull.current.style.transform = `translate(${p.current.x}px, ${y}px)`
    // the cord runs from the foot of the reel to the swivel, so it lengthens and leans as the card is pulled
    const th = sim.current.th
    const dy = 12 + y // from where the cord comes out to the swivel
    const ex = p.current.x * Math.cos(th) - dy * Math.sin(th)
    const ey = 92 + p.current.x * Math.sin(th) + dy * Math.cos(th)
    cord.current?.setAttribute('d', `M0 92L${ex.toFixed(1)} ${ey.toFixed(1)}`)
  }
  // the pendulum, and the scroll's small kick to it
  useEffect(() => {
    const el = rig.current
    const site = el?.closest<HTMLElement>('.site')
    if (!el || !site || reduced.current) return
    const s = sim.current
    const tick = (_: number, ms: number) => {
      if (s.out) return
      const dt = Math.min(ms, 50) / 1000
      s.t += dt
      if (s.drag) {
        // held: the card hangs along the cord, turned a little toward the pull
        s.th += (-Math.atan2(p.current.x, 300 + p.current.y) * 0.4 - s.th) * 0.2
        s.om = 0
        gsap.set(el, { rotation: (s.th * 180) / Math.PI })
        draw()
        return
      }
      s.om += (-W0 * W0 * Math.sin(s.th) - DAMP * s.om + DRIVE * Math.sin(W0 * s.t)) * dt
      s.th = clamp(s.th + s.om * dt, -MAX, MAX)
      gsap.set(el, { rotation: (s.th * 180) / Math.PI })
      draw()
    }
    gsap.ticker.add(tick)
    let last = site.scrollTop
    const stop = onScroll(site, (y) => {
      const d = y - last
      last = y
      if (!s.out) s.om += clamp(d * 0.00035, -0.0105, 0.0105) // a restrained nudge: scrolling sways the card a few degrees, it does not throw it about
    })
    return () => {
      gsap.ticker.remove(tick)
      stop()
    }
  }, [])

  // The reel stays where it is hung, at the top of its company. As the page is scrolled the card is kept in view by the cord coming out of it: the cord lengthens by as much
  // as the page has gone past, a little behind the scroll, so it is seen to be drawn out. At the end of the company's stops it stops: the card does not go below them.
  useEffect(() => {
    const el = rig.current
    const site = el?.closest<HTMLElement>('.site')
    const col = el?.closest<HTMLElement>('.trail')
    if (!el || !site || !col) return
    const phone = window.matchMedia('(max-width: 899px)') // on a phone the card is behind the stops, and follows them down the same way
    const place = (animate: boolean) => {
      const m = inner.current ? getComputedStyle(inner.current).transform : 'none'
      const k = m === 'none' ? 1 : Number.parseFloat(m.slice(7)) || 1 // the card is drawn at this scale
      const f = col.offsetHeight ? col.getBoundingClientRect().height / col.offsetHeight : 1 // the page may be scaled to fit the window
      const top = (col.getBoundingClientRect().top - site.getBoundingClientRect().top) / f // where the company's stops begin, in the page's px
      const room = Math.max(0, col.offsetHeight - (190 + 372) * k - 10) // how far the card can go down: to the foot of the stops
      const hold = phone.matches ? 64 : 90 // how far below the top of the window the card is held: under the menu bar
      const want = clamp(hold - top, 0, room) / k
      gsap.to(base.current, { y: want, duration: animate && !reduced.current ? 0.5 : 0, ease: 'power3.out', overwrite: true, onUpdate: draw })
    }
    const stop = onScroll(site, () => place(true))
    const again = () => place(false)
    place(false)
    window.addEventListener('resize', again)
    return () => {
      stop()
      window.removeEventListener('resize', again)
    }
  }, [])

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gsap.killTweensOf(p.current)
    const m = inner.current ? getComputedStyle(inner.current).transform : 'none'
    const k = m === 'none' ? 1 : Number.parseFloat(m.slice(7)) || 1 // the card is drawn at this scale
    drag.current = { id: e.pointerId, x0: e.clientX - p.current.x * k, y0: e.clientY - p.current.y * k, k }
    sim.current.drag = true
  }
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const x = (e.clientX - d.x0) / d.k
    const y = (e.clientY - d.y0) / d.k
    const r = Math.hypot(x, y)
    const MAXPULL = 230
    const f = r ? (MAXPULL * Math.tanh(r / MAXPULL)) / r : 1 // the cord stiffens as it runs out: the further out, the harder it pulls back
    p.current.x = x * f
    p.current.y = y < 0 ? y * f * 0.15 : y * f // the card cannot go up into the reel
    draw()
  }
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return
    drag.current = null
    const s = sim.current
    s.drag = false
    s.om += clamp(p.current.x / 200, -1, 1) * 0.56 // let go: the reel snaps the card back, and it swings as it arrives
    gsap.to(p.current, { x: 0, y: 0, duration: reduced.current ? 0.01 : 0.9, ease: 'elastic.out(1, 0.45)', onUpdate: draw })
  }

  useEffect(() => {
    sim.current.out = !inView
  }, [inView])

  // a new stop: the same company changes the printed designation and dates; a new company is a new card
  useEffect(() => {
    if (target.id === shown.id) return
    const c = card.current
    const i = info.current
    const r = rule.current
    if (!c || !i || reduced.current) {
      setShown(target)
      return
    }
    gsap.killTweensOf([c, i, r])
    const swap = () => setShown(latest.current) // always the newest stop, even if several went by (fast scrolling)
    if (target.company === shown.company) {
      gsap
        .timeline()
        .to(i, { opacity: 0, y: -8, duration: 0.16, ease: 'power2.in' })
        .call(swap)
        .fromTo(i, { y: 10 }, { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out' })
        .fromTo(r, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, '<')
    } else {
      // a new company: the card stays where it hangs and its face changes: a plain cross-fade, no swing
      gsap
        .timeline()
        .to(c, { opacity: 0, duration: 0.25, ease: 'power1.in' })
        .call(swap)
        .set(r, { scaleX: 0 })
        .to(c, { opacity: 1, duration: 0.35, ease: 'power1.out' })
        .to(r, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, '<0.1')
    }
  }, [target.id]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="badge" style={{ ['--a' as string]: shown.accent, ...shown.theme }} aria-label={`ID card: ${profile.name}, ${shown.company}, ${shown.period}`} role="img">
      {/* the reel stays where it is hung; only the cord comes out of it */}
      <div className="badge__fixed">
        <div className="badge__inner">
          {/* the retractable reel, hung from its carabiner at the pivot: a silver-rimmed black body, and a thin cord that comes out of its foot (drawn in draw()) when the card is pulled */}
          <svg className="badge__strap" width="120" height="130" viewBox="-60 0 120 130" aria-hidden="true">
            <defs>
              <radialGradient id="reel-body" cx="38%" cy="32%" r="75%">
                <stop offset="0" stopColor="#3a3b3f" />
                <stop offset="1" stopColor="#111214" />
              </radialGradient>
              <linearGradient id="reel-metal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#f4f5f7" />
                <stop offset="0.5" stopColor="#a4a8b0" />
                <stop offset="1" stopColor="#e3e5e9" />
              </linearGradient>
            </defs>
            <g transform="scale(0.78)">
              <path d="M-30 40C-34 14-14 2 6 2C26 2 34 14 34 30L34 44" fill="none" stroke="url(#reel-metal)" strokeWidth="5" strokeLinecap="round" />
              <ellipse cx="0" cy="70" rx="38" ry="48" fill="url(#reel-metal)" stroke="#8d9199" strokeWidth="1" />
              <ellipse cx="1" cy="72" rx="32" ry="42" fill="url(#reel-body)" />
            </g>
            <path ref={cord} d="M0 92L0 104" stroke="#0c0c0e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      </div>
      {/* the card, its strap and the swivel swing from the foot of the reel, where the cord comes out */}
      <div className="badge__rig" ref={rig}>
        <div className="badge__inner badge__inner--hang" ref={inner}>
          <div className="badge__pull" ref={pull}>
            <div className="badge__hang">
              <div className="badge__card" ref={card} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                <img className="badge__photo" src="/portraits/me-id.png" alt="" width={240} height={240} draggable={false} />
                <i className="badge__hole" />
                <div className="badge__top">
                  {shown.wordmark ? (
                    <img className="badge__wordmark" src={shown.wordmark} alt={shown.company} draggable={false} />
                  ) : (
                    <>
                      {shown.logo && <img src={shown.logo} alt="" width={30} height={30} draggable={false} />}
                      <b>{shown.company}</b>
                    </>
                  )}
                </div>
                <div className="badge__foot">
                  <span className="badge__rule" ref={rule} />
                  <div className="badge__info" ref={info}>
                    <p className="badge__period">{shown.period}</p>
                  </div>
                </div>
              </div>
            </div>
            <svg className="badge__clasp" width="80" height="120" viewBox="-40 100 80 120" aria-hidden="true">
              <path d="M-6 103h12l-3.5 16a2.5 2.5 0 0 1-5 0z" fill="#16171a" />
              <ellipse cx="0" cy="128" rx="6.5" ry="9" fill="none" stroke="url(#reel-metal)" strokeWidth="2.4" />
              <rect x="-18" y="124" width="36" height="90" rx="3" fill="rgba(255,255,255,0.6)" stroke="rgba(255,255,255,0.95)" />
              <circle cx="0" cy="138" r="7" fill="#dfe1e5" stroke="#9a9ea6" />
              <circle cx="0" cy="138" r="3.6" fill="#8a8e96" />
              <circle cx="0" cy="172" r="10" fill="url(#reel-metal)" stroke="#8e929a" />
              <circle cx="0" cy="172" r="5.5" fill="#c9ccd2" stroke="#8e929a" />
              <circle cx="0" cy="172" r="1.8" fill="#6f737b" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}
