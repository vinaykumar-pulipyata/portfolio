import { useEffect, useRef } from 'react'
import { profile } from '../config/profile'
import { startMagnet } from './magnet'
import { kits } from '../site/portraits'
import Sky from '../site/Sky'
import './TitleScreen.css'

const YEAR = new Date().getFullYear()

/** How long the name takes to become the cover's name (ms), and the title stays on screen for this long after Enter. */
export const ZOOM_MS = 2100

/** How long the name is held on screen before it moves on by itself, with nothing to press (ms). After the hello, the title first settles in (see TitleScreen.css), so it holds longer. */
const HOLD_MS = 1500

/** After the hello: the sky is seen for a moment, then "VKP" comes up out of the background, turns in the middle of the screen and zaps to the top left corner (where the cover's "VKP" is) as the name grows (ms). */
const INTRO_DELAY_MS = 1400 // the hello's zoom into its o is over by then
const INTRO_IN_MS = 450
const INTRO_SPIN_MS = 900 // five full turns
const INTRO_ZAP_MS = 280
const INTRO_NAME_MS = 600
const INTRO_AFTER_ZAP_MS = 250 // the name is nearly there; then the portrait comes up
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SLIDE_MS = 1500

interface Props {
  onBegin: () => void
  /** Set by the parent once begin was triggered: the camera zooms into the name and the overlay fades out. */
  leaving: boolean
  /** The title was reached through the hello, which zoomed into its o over it: its words settle in as the hello gives way, instead of the whole title fading in. This stays true: if it went back to false (when the hello is gone) the title would start again from nothing. */
  fromHello?: boolean
  /** The title is already there, beneath the hello, so that its sky (a WebGL canvas, with a shader to build) is ready before it is needed; its words stay hidden and it does not go on by itself. */
  waiting?: boolean
}

/** One span per letter, so that each can be moved on its own (see magnet.ts). */
const Letters = ({ text }: { text: string }) =>
  [...text].map((c, i) => (
    <span key={i} className="title__ch" aria-hidden="true">
      {c}
    </span>
  ))

/**
 * Overlay shown on the laptop's screen: the name, held for a moment and then carried on by itself (there is no Enter key and nothing to press). The letters are
 * magnetic: the pointer (or a finger) pushes the ones near it away and they spring back. Then "Pulipyata" slides away, the portrait slides in and "Vinay Kumar" settles into the cover.
 */
export default function TitleScreen({ onBegin, leaving, fromHello = false, waiting = false }: Props) {
  const began = useRef(false)
  const root = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const initials = useRef<HTMLDivElement>(null)
  const spin = useRef<HTMLSpanElement>(null)
  const words = profile.name.split(' ') // Vinay, Kumar, Pulipyata: "Vinay Kumar" on the first line, "Pulipyata" on the next
  const intro = (fromHello || waiting) && !reducedMotion() // the initials come first, and the name grows after them (with reduced motion the name is simply there)

  useEffect(() => {
    if (waiting) return
    const begin = () => {
      if (began.current) return
      began.current = true
      onBegin()
    }
    const box = initials.current
    const turn = spin.current
    const name = heading.current
    const page = root.current
    if (!intro || !box || !turn || !name || !page) {
      const t = setTimeout(begin, reducedMotion() ? 800 : HOLD_MS)
      return () => clearTimeout(t)
    }

    // 1. "VKP" comes up out of the background, 2. turns in the middle of the screen, 3. zaps to the top left corner as the name grows, 4. the portrait comes up (onBegin)
    let dead = false
    const timers: number[] = []
    const anims: Animation[] = []
    const wait = (ms: number) => new Promise<void>((go) => timers.push(window.setTimeout(go, ms)))
    const play = (el: HTMLElement, keys: Keyframe[], duration: number, easing: string) => {
      const a = el.animate(keys, { duration, easing, fill: 'forwards' })
      anims.push(a)
      return a
    }
    void (async () => {
      await wait(INTRO_DELAY_MS)
      if (dead) return
      play(box, [{ transform: 'scale(0.04)', opacity: 0, filter: 'blur(16px)' }, { opacity: 1, offset: 0.45 }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0px)' }], INTRO_IN_MS, 'cubic-bezier(0.16, 0.8, 0.2, 1)')
      await wait(INTRO_IN_MS)
      if (dead) return
      // where the cover's "VKP" is (the bar's mark, in the page's own pixels)
      const pageBox = page.getBoundingClientRect()
      const s = page.offsetWidth ? pageBox.width / page.offsetWidth : 1
      const mark = document.querySelector<HTMLElement>('.bar__mark')?.getBoundingClientRect()
      const to = mark && mark.width > 0 ? mark : new DOMRect(pageBox.left + 24 * s, pageBox.top + 19 * s, 34 * s, 24 * s)
      const g = box.getBoundingClientRect()
      const grow = to.width / g.width
      const gx = g.left + g.width / 2
      const gy = g.top + g.height / 2
      const dx = (to.left + to.width / 2 - gx) / s
      const dy = (to.top + to.height / 2 - gy) / s
      play(turn, [{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(1800deg)' }], INTRO_SPIN_MS, 'cubic-bezier(0.45, 0, 0.9, 0.7)')
      await wait(INTRO_SPIN_MS)
      if (dead) return

      play(box, [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${grow})` }], INTRO_ZAP_MS, 'cubic-bezier(0.1, 0.6, 0.2, 1)')
      // and the name grows while it does
      play(name, [{ transform: 'scale(0.5)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], INTRO_NAME_MS, 'cubic-bezier(0.2, 0.8, 0.2, 1)')
      await wait(INTRO_ZAP_MS + INTRO_AFTER_ZAP_MS)
      if (dead) return
      magnet.current?.measure() // the letters have their places now
      begin()
    })()
    return () => {
      dead = true
      timers.forEach(clearTimeout)
      anims.forEach((a) => a.cancel())
    }
    // onBegin is stable for the life of the title; fromHello is what it is when the waiting ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting])

  // the portrait that slides in on Enter is fetched and decoded while the title waits, so it is there to be seen the moment it starts to move
  useEffect(() => {
    const i = new Image()
    i.src = kits.white.hero.src
    void i.decode?.().catch(() => {})
  }, [])

  // every letter is its own object, pushed away from the pointer and sprung back (see magnet.ts); with reduced motion they stay where they are
  const magnet = useRef<ReturnType<typeof startMagnet> | null>(null)
  useEffect(() => {
    const el = heading.current
    const page = root.current
    if (!el || !page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const letters = [...el.querySelectorAll<HTMLElement>('.title__ch')]
    const m = startMagnet(page, letters)
    magnet.current = m
    // the letters' places are known once the font is in
    document.fonts?.ready.then(() => m.measure())
    return () => {
      m.stop()
      magnet.current = null
    }
  }, [])

  // When it carries on: the words stay where they are (the cover has them in the same places, at the same size); the portrait comes up from behind them; the
  // rest of the title ("Portfolio", the line at the foot) fades; and then the title itself fades, onto the cover.
  useEffect(() => {
    if (!leaving) return
    const page = root.current
    if (!page) return
    magnet.current?.stop() // the letters go home, and stay there
    magnet.current = null
    page.querySelectorAll<HTMLElement>('.title__ch').forEach((l) => (l.style.willChange = 'auto')) // so they stay sharp as they grow
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return // the title just fades onto the cover
    const anims: Animation[] = []
    let portrait: HTMLElement | null = null
    let raf = 0
    let frames = 0
    // The cover mounts in the same moment as Enter is pressed, so its words and portrait may not have a place yet: wait (a few frames at most) until
    // they do, and then start.
    const ready = () => {
      const slot = document.querySelector<HTMLElement>('.hero__img')
      const word = document.querySelector<HTMLElement>('[data-hero="kumar"] .w__ch')
      return !!slot && slot.getBoundingClientRect().width > 0 && !!word
    }
    const wait = () => {
      if (ready() || ++frames > 30) run()
      else raf = requestAnimationFrame(wait)
    }
    const run = () => {
      const box = page.getBoundingClientRect()
      const s = page.offsetWidth ? box.width / page.offsetWidth : 1

      const slot = document.querySelector<HTMLElement>('.hero__img')
      const r = slot?.getBoundingClientRect()
      // The portrait slides up from the bottom of the screen over the name: a copy of the cover's portrait, which ends in the place where the cover has it (the
      // name is behind it there). The cover's own portrait waits underneath and takes over as the title fades, in the same place.
      const content = page.querySelector<HTMLElement>('.title__content')
      const src = slot?.querySelector('img')?.currentSrc || kits.white.hero.src // (the title is always the white theme's)
      if (content && slot && r && src) {
        const c = content.getBoundingClientRect()
        portrait = document.createElement('div')
        portrait.className = 'title__portrait'
        portrait.style.cssText = `left:${(r.left - c.left) / s}px;top:${(r.top - c.top) / s}px;width:${r.width / s}px;height:${r.height / s}px`
        const img = new Image()
        img.src = src
        img.alt = ''
        portrait.appendChild(img)
        content.appendChild(portrait)
        // it comes up from the bottom of the screen, to the place the cover has it, over the name
        const rise = Math.max(r.height, (box.bottom - r.top) / s)
        anims.push(
          portrait.animate([{ transform: `translateY(${rise}px)` }, { transform: 'none' }], { duration: SLIDE_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' }),
        )
      }
    }
    wait()
    return () => {
      cancelAnimationFrame(raf)
      anims.forEach((a) => a.cancel())
      portrait?.remove()
    }
  }, [leaving])

  return (
    <main ref={root} className={`title${leaving ? ' title--leaving' : ''}${fromHello ? ' title--from-hello' : ''}${waiting ? ' title--waiting' : ''}${intro ? ' title--intro' : ''}`} aria-hidden={leaving}>
      <Sky on={!waiting} className="title__sky" />
      <div className="title__content">
        {/* the initials: they come up out of the background, turn, and zap to the corner (see the effect above) */}
        <div className="title__initials" ref={initials} aria-hidden="true">
          <span className="title__spin" ref={spin}>
            <span className="title__init">V</span>
            <span className="title__init">K</span>
            <span className="title__init title__init--p">P</span>
          </span>
        </div>
        <h1 className="title__name" ref={heading} aria-label={`${profile.name}, Portfolio`}>
          <span className="title__line">
            {words.slice(0, 2).map((w) => (
              <span key={w} className="title__row">
                <span className="title__word">
                  <Letters text={w} />
                </span>
              </span>
            ))}
          </span>
          <span className="title__line title__line--last">
            <span className="title__word">
              <Letters text={words.slice(2).join(' ')} />
            </span>
          </span>
          <span className="title__line title__line--sub">
            <span className="title__word">
              <Letters text="Portfolio" />
            </span>
          </span>
        </h1>
      </div>

      <p className="title__footer">v1.0 · © {YEAR} {profile.name}</p>
    </main>
  )
}
