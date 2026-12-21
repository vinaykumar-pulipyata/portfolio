import { useEffect, useRef } from 'react'
import { profile } from '../../config/profile'
import type { Kit } from '../portraits'
import Word from '../Word'
import Venom from '../venom/Venom'
import { onScroll } from '../scroll'

/**
 * The cover. The name is the page: two enormous words stacked at the left, "Vinay" over "Kumar", and the standing portrait at the right, head to waist.
 * These are the words the title screen flies to (data-hero), so the two screens meet exactly.
 */
export default function Hero({
  kit,
  venom,
}: {
  kit: Kit
  /** While set, the symbiote takes the portrait over: from this one to that one, in its colour. */
  venom?: { from: string; to: string; onMid: () => void; onDone: () => void; onProgress?: (p: number) => void } | null
}) {
  const p = kit.hero
  const fig = useRef<HTMLElement>(null)

  // As the page is scrolled the portrait shrinks toward the middle of the name, goes behind the letters and fades; the small figure that scrolls with the
  // page (Floater.tsx) arrives as it goes. All of it is on the portrait's own box (the picture inside it has its own small parallax and the symbiote's canvas).
  // Scrolling back up undoes it. On a phone it does not do this at all. With reduced motion the portrait stays as it is.
  useEffect(() => {
    const el = fig.current
    const site = el?.closest<HTMLElement>('.site')
    if (!el || !site || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const clamp = (x: number) => Math.min(1, Math.max(0, x))
    const phone = window.matchMedia('(max-width: 899px)') // the same width as site.css calls a phone
    const tick = () => {
      if (phone.matches) {
        // on a phone the portrait stays as it is: it does not shrink, go behind the name or fade, it only scrolls away with the page
        el.style.transform = ''
        el.style.zIndex = ''
        el.style.opacity = ''
        el.style.removeProperty('--fade')
        return
      }
      const height = site.querySelector<HTMLElement>('#top')?.offsetHeight || site.clientHeight
      const s = clamp(site.scrollTop / (height * 0.5))
      const e = s * s * (3 - 2 * s)
      el.style.transformOrigin = '50% var(--name-mid)' // the middle of the name
      el.style.transform = e > 0 ? `translateX(-50%) scale(${(1 - 0.62 * e).toFixed(3)})` : ''
      el.style.zIndex = s > 0.3 ? '0' : '' // the name is at 1: behind it from here
      el.style.setProperty('--fade', `${(e * 34).toFixed(1)}%`) // the cut foot of the portrait fades out as it shrinks
      el.style.opacity = String(1 - clamp((s - 0.65) / 0.35))
    }
    const stop = onScroll(site, tick)
    window.addEventListener('resize', tick)
    tick()
    return () => {
      stop()
      window.removeEventListener('resize', tick)
    }
  }, [])
  return (
    <section className="hero" id="top" data-theme="light" aria-label="Introduction">
      <figure className="hero__fig" ref={fig}>
        <div className={`hero__img${venom ? ' hero__img--venom' : ''}`} data-par="0.05">
          <img src={p.src} srcSet={p.sm ? `${p.sm} 480w, ${p.src} ${p.w}w` : undefined} sizes="(max-width: 899px) 78vw, 640px" width={p.w} height={p.h} alt={p.alt} fetchPriority="high" decoding="async" />
          {venom && <Venom from={venom.from} to={venom.to} onMid={venom.onMid} onDone={venom.onDone} onProgress={venom.onProgress} />}
        </div>
      </figure>

      <h1 className="hero__name" aria-label={profile.name}>
        <span className="hero__row" data-hero="vinay">
          <Word text="Vinay" />
        </span>
        <span className="hero__row" data-hero="kumar">
          <Word text="Kumar" />
        </span>
        <span className="hero__row hero__row--sub" data-hero="pulipyata">
          <Word text={profile.name.split(' ').slice(2).join(' ')} />
        </span>
      </h1>

      <div className="hero__text">
        <p className="hero__lead">
          {'</Software Developer> : '}I build the systems that run <em>behind</em> the experience.
        </p>
        <p className="hero__meta">
          Team Lead, Tech Mahindra · Hyderabad
        </p>
      </div>
    </section>
  )
}
