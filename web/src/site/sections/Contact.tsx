import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { profile } from '../../config/profile'
import { GITHUB_PATH, LINKEDIN_PATH } from '../brandIcons'
import ContactForm from '../ContactForm'
import DinoGame from '../DinoGame'
import { kits, type Kit, type Mode } from '../portraits'
import Venom from '../venom/Venom'
import { onScroll, ScrollTrigger } from '../scroll'

const YEAR = new Date().getFullYear()

const SAY = 'Have an opportunity, a question, or just want to say hi?'

/** Where the palm is in the picture (as a fraction of its width and height): the form comes out of this point. */
const PALM = { x: 0.155, y: 0.38 }

/** The sparks that stream from the palm as the form opens: a fixed set (a direction, a distance, a size and when each leaves), so that scrolling back plays the same way. */
const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const a = (-70 + (i / 15) * 140 + ((i * 37) % 17) - 8) * (Math.PI / 180) // fanned out to the right, toward where the form is
  const d = 120 + ((i * 53) % 190)
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, size: 4 + ((i * 7) % 6), at: 0.04 + ((i * 11) % 9) * 0.035 }
})

/** The last page: the address, large, then the form, the game, and the foot of the page: the copyright and the two profiles. */
export default function Contact({ kit, venomTo }: { kit: Kit; venomTo: Mode | null }) {
  const [hint, setHint] = useState('Tap, or press Space, to play')
  const form = useRef<HTMLDivElement>(null)
  const figure = useRef<HTMLDivElement>(null)
  // While the theme is changed the symbiote takes this figure over too (as it does the cover's portrait and the small figure), from the old outfit to the new one. It runs
  // on its own clock, so it is kept here until it has finished.
  const [takeover, setTakeover] = useState<{ from: string; to: string } | null>(null)
  useEffect(() => {
    if (!venomTo) return
    const el = figure.current
    const site = el?.closest<HTMLElement>('.site')
    if (!el || !site || !el.offsetWidth) return // no figure on a phone
    const r = el.getBoundingClientRect()
    const s = site.getBoundingClientRect()
    if (r.bottom < s.top || r.top > s.bottom) return // there is nothing to take over while the figure is out of sight
    const old: Mode = venomTo === 'black' ? 'white' : 'black'
    setTakeover({ from: kits[old].contact.src, to: kits[venomTo].contact.src })
  }, [venomTo])
  const glow = useRef<HTMLSpanElement>(null)
  const say = useRef<HTMLParagraphElement>(null)

  // The figure is as tall as the form is: from the top of his head to his palm (81% of the picture) is the form's height, so he reaches exactly as high as the form does.
  // The form's height is measured (it changes with the width, the message count and the status line), and the figure's width follows from it (the picture is 585 by 1080).
  useEffect(() => {
    const box = form.current
    const grid = box?.parentElement
    if (!box || !grid) return
    const size = () => grid.style.setProperty('--fig-w', `${((box.offsetHeight / PALM.y) * 585) / 1080}px`)
    size()
    const ro = new ResizeObserver(size)
    ro.observe(box)
    return () => {
      ro.disconnect()
      grid.style.removeProperty('--fig-w')
    }
  }, [])

  // The form opens up from the open palm, and it is the scroll that opens it: as the section comes up the page, light gathers at the hand, sparks stream out of it, and
  // the glass grows out of the palm (turning from a slant to face you, its corners rounding out, its blur clearing), then its fields settle in. It is one GSAP
  // timeline scrubbed by the scroll (Lenis smooths it), so scrolling back closes it again into the hand.
  useEffect(() => {
    const box = form.current
    const pic = figure.current
    const bloom = glow.current
    const bubble = say.current
    const site = box?.closest<HTMLElement>('.site')
    const grid = box?.parentElement
    if (!box || !pic || !bloom || !bubble || !site || !grid) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.classList.add('in')
      return
    }
    const fields = [...box.querySelectorAll<HTMLElement>('.cf > *')]
    const sparks = [...grid.querySelectorAll<HTMLElement>('.contact__spark')]

    // the palm, in the grid's own pixels. Both boxes are measured by where the layout puts them (offsetLeft and the like), which the scaling and turning below do not
    // change; their drawn rectangles, while they are turned and small, would not say where they are.
    const place = () => {
      if (!pic.offsetWidth) {
        // no figure on a phone: the form opens from the middle of its own lower edge
        gsap.set(box, { transformOrigin: '50% 100%' })
        return
      }
      const px = pic.offsetLeft + pic.offsetWidth * PALM.x
      const py = pic.offsetTop + pic.offsetHeight * PALM.y
      gsap.set(box, { transformOrigin: `${px - box.offsetLeft}px ${py - box.offsetTop}px` })
      for (const el of [bloom, ...sparks]) {
        el.style.left = `${px}px`
        el.style.top = `${py}px`
      }
    }

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
    // The order: he comes in from the right; when he has arrived the message pops up and is typed; then the form opens out of his palm (OPEN is when that begins).
    const OPEN = 0.95
    tl.fromTo(pic, { x: 420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: 'power2.out' }, 0)
    // the light gathers at the palm, flares, and goes out
    tl.fromTo(bloom, { opacity: 0, scale: 0.15 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' }, OPEN + 0.04)
    tl.to(bloom, { opacity: 0, scale: 2.8, duration: 0.5, ease: 'power1.out' }, OPEN + 0.26)
    // the sparks leave the hand, drift toward where the form will be, and fade
    sparks.forEach((el, i) => {
      const sp = SPARKS[i]
      tl.fromTo(el, { x: 0, y: 0, opacity: 0, scale: 0.4 }, { x: sp.x, y: sp.y, opacity: 1, scale: 1, duration: 0.2, ease: 'power1.out' }, OPEN + sp.at)
      tl.to(el, { x: sp.x * 1.5, y: sp.y * 1.5 - 30, opacity: 0, scale: 0.2, duration: 0.4, ease: 'power1.in' }, OPEN + sp.at + 0.2)
    })
    // the glass grows out of the palm: from a bubble, turned away, to the form facing you
    tl.fromTo(
      box,
      { transformPerspective: 1100, scale: 0.05, rotateY: -42, rotateX: 14, filter: 'blur(18px)', borderRadius: '160px' },
      { scale: 1, rotateY: 0, rotateX: 0, filter: 'blur(0px)', borderRadius: '28px', duration: 0.6, ease: 'power2.out' },
      OPEN + 0.1,
    )
    tl.fromTo(box, { opacity: 0 }, { opacity: 1, duration: 0.2 }, OPEN + 0.1)
    // then its fields settle in, one after another
    tl.fromTo(fields, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.05, ease: 'power2.out' }, OPEN + 0.3)
    // the pop-up message comes up once he has arrived (from its tail, by the figure), and its words are typed out; the untyped rest is kept (invisible) so the bubble does not resize
    const typed = bubble.firstElementChild as HTMLElement
    const rest = bubble.lastElementChild as HTMLElement
    const type = { n: 0 }
    tl.fromTo(bubble, { opacity: 0, scale: 0.6, transformOrigin: '100% 85%' }, { opacity: 1, scale: 1, duration: 0.15, ease: 'back.out(1.6)' }, 0.5)
    tl.to(
      type,
      {
        n: SAY.length,
        duration: 0.3,
        onUpdate: () => {
          const k = Math.round(type.n)
          typed.textContent = SAY.slice(0, k)
          rest.textContent = SAY.slice(k)
        },
      },
      0.6,
    )
    place()

    // The scroll sets how far the timeline has got, from where the PALM is now in the box (read on every frame, so nothing measured earlier can be out of date). It
    // starts as the palm comes up into the window (the hand is under the form), and is whole when the palm is 72% of the way down, or at the end of the page if
    // that comes first: nothing happens before the hand can be seen.
    const drive = () => {
      const sb = site.getBoundingClientRect()
      const s = site.offsetWidth ? sb.width / site.offsetWidth : 1 // the page may be scaled to fit a window
      const vh = site.clientHeight
      const top = (grid.getBoundingClientRect().top - sb.top) / s
      const hand = pic.offsetWidth > 0 // on a phone there is no figure
      // what the scroll follows: the palm; on a phone, the form's own top (so the form opens as it comes up the screen, not when its foot has come into view)
      const palm = top + (hand ? pic.offsetTop + pic.offsetHeight * PALM.y : box.offsetTop)
      const left = ScrollTrigger.maxScroll(site) - site.scrollTop // how much further the page can go
      const from = vh * (hand ? 1 : 0.9)
      // whole when the palm is 85% of the way down (on a phone: when the form's top is 30% down), or where it gets to at the very end of the page if that is not as far (the LARGER height)
      const to = Math.min(Math.max(vh * (hand ? 0.85 : 0.3), palm - left + 2), from - 160)
      let p = Math.min(1, Math.max(0, (from - palm) / (from - to)))
      if (left < 4 && palm < from) p = 1 // at the end of the page, with the hand in view: it is open
      gsap.to(tl, { progress: p, duration: 0.7, ease: 'power2.out', overwrite: 'auto' }) // a little behind the scroll, so it is seen to follow it
    }
    const stop = onScroll(site, drive)
    const onResize = () => {
      place()
      drive()
    }
    window.addEventListener('resize', onResize)
    const ro = new ResizeObserver(onResize) // the figure's size follows the form's height
    ro.observe(pic)
    drive()
    return () => {
      stop()
      ro.disconnect()
      window.removeEventListener('resize', onResize)
      gsap.killTweensOf(tl)
      tl.kill()
      gsap.set([box, pic, bloom, bubble, ...sparks, ...fields], { clearProps: 'all' })
      typed.textContent = SAY
      rest.textContent = ''
    }
  }, [])

  return (
    <section className="contact" id="contact" data-theme="dark" aria-labelledby="contact-h">
      <h2 className="contact__big rv" id="contact-h">
        Contact
      </h2>
      <p className="label contact__line rv">
        Let’s talk
        {profile.email && (
          <>
            {' : '}
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </>
        )}
      </p>
      <div className="contact__grid">
        <p className="contact__say" ref={say} aria-label={SAY}>
          <span aria-hidden="true">{SAY}</span>
          <span aria-hidden="true" style={{ opacity: 0 }} />
        </p>
        <span className="contact__glow" ref={glow} aria-hidden="true" />
        {SPARKS.map((s, i) => (
          <span key={i} className="contact__spark" style={{ width: s.size, height: s.size }} aria-hidden="true" />
        ))}
        <div className="contact__form palm" ref={form}>
          <ContactForm />
        </div>
        <div className={`contact__fig${takeover ? ' contact__fig--venom' : ''}`} ref={figure}>
          <img key={kit.contact.src} src={kit.contact.src} width={kit.contact.w} height={kit.contact.h} alt={kit.contact.alt} loading="lazy" decoding="async" />
          {takeover && <Venom from={takeover.from} to={takeover.to} onMid={() => {}} onDone={() => setTakeover(null)} />}
        </div>
      </div>
      <footer className="foot">
        <div className="contact__game rv">
          <DinoGame onLabel={setHint} />
        </div>
        <div className="foot__row">
          <nav className="foot__links" aria-label="Profiles">
            {profile.links.github && (
              <a href={profile.links.github} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d={GITHUB_PATH} />
                </svg>
                GitHub
              </a>
            )}
            {profile.links.linkedin && (
              <a href={profile.links.linkedin} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d={LINKEDIN_PATH} />
                </svg>
                LinkedIn
              </a>
            )}
          </nav>
          <p className="foot__hint" aria-live="polite">
            {hint}
          </p>
          <p className="foot__copy">
            © {YEAR} {profile.name}
          </p>
        </div>
      </footer>
    </section>
  )
}
