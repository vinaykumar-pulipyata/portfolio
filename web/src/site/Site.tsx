import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { about } from '../config/about'
import { kits, type Mode } from './portraits'
import { canVenom } from './venom/support'
import { warmVenom } from './venom/media'
import { profile } from '../config/profile'
import Contact from './sections/Contact'
import Craft from './sections/Craft'
import Floater from './Floater'
import Hero from './sections/Hero'
import Journey from './sections/Journey'
import Statement from './sections/Statement'
import Work from './sections/Work'
import World from './sections/World'
import Sky from './Sky'
import { animate, scroll } from 'motion'
import { hoverEffects } from './fx'
import LottieIcon, { type LottieControl } from './LottieIcon'
import logoRing from './lottie/logo-ring.json'
import { scrollToTop, startSmoothScroll, topInBox } from './scroll'
import { useSiteMotion } from './useSiteMotion'
import './site.css'

/**
 * Set this to true to show only the cover; the rest (the journey, my world, what I do, selected work, the statement
 * and contact) is then left out.
 */
const HERO_ONLY = false

/** Set this to true to bring back "my world" (the Travelling and Photography sections, with the line that introduces them). They are left out for now. */
const SHOW_WORLD = false


const NAV = [
  { id: 'top', label: 'About' }, // the cover: the name, the portrait and the introduction
  { id: 'journey', label: 'Experience' },
  { id: 'craft', label: 'Skills' },
  ...(SHOW_WORLD ? [{ id: 'world', label: 'World' }] : []),
  { id: 'work', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
]
const IDS = ['top', 'journey', 'world', 'craft', 'work', 'statement', 'contact'] as const

/**
 * The website: one long page that scrolls inside whatever it is put in (the laptop's screen, or the window on a phone). A cover with the name,
 * then about, my world, the portraits, the journey, what I do, selected work, a statement and contact; a thin bar on top follows you.
 */
export default function Site({ onDeskMode }: { onDeskMode?: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('white') // always the white theme on arrival: the title it follows is white
  const { active } = useSiteMotion(root, IDS, mode)
  const bar = useRef<HTMLSpanElement>(null)
  const ring = useRef<LottieControl>(null)
  const [menu, setMenu] = useState(false)
  const kit = kits[mode]
  const [venom, setVenom] = useState<Mode | null>(null) // the mode the symbiote is turning the portrait into, while it plays
  const sweep = useRef(1) // how far the sky has got in turning into that mode (a time-lapse of the day going to night, or the night to day): the takeover reports it (0 to 1), and the sky reads it every frame
  const venomProps = useMemo(() => {
    if (!venom) return null
    const to = venom
    const from: Mode = to === 'black' ? 'white' : 'black'
    return {
      from: kits[from].hero.src,
      to: kits[to].hero.src,
      onMid: () => setMode(to),
      onProgress: (p: number) => {
        sweep.current = p
      },
      onDone: () => {
        sweep.current = 1
        setVenom(null)
      },
    }
  }, [venom])
  const toggleTheme = () => {
    if (venom) return // the takeover in progress is let finish
    const next: Mode = mode === 'white' ? 'black' : 'white'
    if (canVenom()) {
      sweep.current = 0 // the sky is still what it was; it turns as the takeover goes on
      setVenom(next)
    } else setMode(next)
  }

  useEffect(() => {
    // The first takeover is prepared out of sight (see warmVenom), when the cover has long settled and the page has nothing to do: both the check that the takeover
    // can run here (which opens a WebGL context) and the preparing itself take a good part of a second where WebGL is drawn in software, and either one while the
    // title is giving way to the cover, or while the portrait is moving, would stop it dead.
    let idle = 0
    const t = setTimeout(() => {
      if (!canVenom()) return
      const run = () => void warmVenom(kits.white.hero.src, kits.black.hero.src)
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(run, { timeout: 8000 })
      else run()
    }, 7000)
    return () => {
      clearTimeout(t)
      if (idle && 'cancelIdleCallback' in window) window.cancelIdleCallback(idle)
    }
  }, [])

  useEffect(() => {
    root.current?.focus({ preventScroll: true }) // the arrow keys, space and page keys scroll it
  }, [])

  // The thin progress line along the top is Motion's scroll(): it is tied to the box's scroll and drawn without the page being rendered again; the buttons, pills and
  // links lift under the pointer (Motion's hover)
  useEffect(() => {
    const box = root.current
    const line = bar.current
    if (!box || !line) return
    const stopLine = scroll(animate(line, { scaleX: [0, 1] }, { ease: 'linear' }), { container: box })
    const stopHover = hoverEffects(box)
    return () => {
      stopLine()
      stopHover()
    }
  }, [])

  // Lenis smooths the wheel and trackpad on the page's box; GSAP's ScrollTrigger follows it (scroll.ts)
  useEffect(() => (root.current ? startSmoothScroll(root.current) : undefined), [])

  const go = useCallback((id: string) => {
    setMenu(false)
    const box = root.current
    if (!box) return
    const el = id === 'top' ? null : box.querySelector(`#${id}`)
    if (id === 'top') scrollToTop(box, 0)
    else if (el) scrollToTop(box, topInBox(box, el))
  }, [])
  const link = (id: string) => (e: MouseEvent) => {
    e.preventDefault()
    go(id)
  }

  const resume = about.resumeUrl

  return (
    <>
    <div className="site-wall" data-mode={mode} aria-hidden="true">
      <Sky on night={(venom ?? mode) === 'black'} sweep={sweep} />
    </div>
    <div className="site" ref={root} tabIndex={-1} data-mode={mode}>
      <span className="progress" ref={bar} aria-hidden="true" />
      <header className={`bar${menu ? ' bar--open' : ''}`}>
        <a className="bar__mark" href="#top" onClick={link('top')} aria-label={`${profile.name}, back to the top`} onMouseEnter={() => ring.current?.replay()}>
          VKP
          {/* a bronze ring is drawn round the mark when the pointer is on it (a Lottie, played from the start each time) */}
          <LottieIcon className="bar__ring" data={logoRing} size={104} height={43} autoplay={false} hideIfReduced controlRef={ring} />
        </a>
        <nav className="bar__nav" aria-label="Sections" hidden={HERO_ONLY}>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={link(n.id)} aria-current={active === n.id ? 'true' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="bar__end">
          {resume && (
            <a className="bar__pill" href={resume} target="_blank" rel="noreferrer">
              Résumé
            </a>
          )}
          {onDeskMode && (
            <button type="button" className="bar__pill bar__pill--ghost" onClick={onDeskMode}>
              Desk mode
            </button>
          )}
          <button type="button" className="bar__burger" hidden={HERO_ONLY} aria-expanded={menu} aria-controls="site-menu" onClick={() => setMenu((m) => !m)}>
            {menu ? 'Close' : 'Menu'}
          </button>
          <button
            type="button"
            className="bar__theme"
            aria-pressed={mode === 'black'}
            aria-label={`Switch to the ${mode === 'white' ? 'black' : 'white'} theme`}
            title={`${mode === 'white' ? 'Black' : 'White'} theme`}
            aria-disabled={venom ? true : undefined}
            onClick={toggleTheme}
          >
          </button>
        </div>
        <nav id="site-menu" className="bar__menu" aria-label="Sections" hidden={!menu}>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={link(n.id)}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>

      {!HERO_ONLY && <Floater root={root} kit={kit} venomTo={venom} />}

      <main>
        <Hero kit={kit} venom={venomProps} />
        {!HERO_ONLY && (
          <>
            <Journey />
            {SHOW_WORLD && <World />}
            <Craft />
            <Work />
            <Statement />
            <Contact kit={kit} venomTo={venom} />
          </>
        )}
      </main>
    </div>
    </>
  )
}
