import { useEffect, useState, type RefObject } from 'react'
import { onScroll, ScrollTrigger, topInBox } from './scroll'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The page's motion, all in one place, all tied to its own scroll container, and all of it GSAP ScrollTriggers on it (see scroll.ts, where Lenis smooths it):
 *  - `.rv` blocks fade/slide in when they come into view (`.rv-img` pictures open out of a clip, `.ln` lines rise out of a mask), once;
 *  - `[data-par]` elements drift a little against the scroll (a gentle parallax, on the element's own transform);
 *  - the section in view is reported (for the bar), with its theme (light or dark) so the bar can match it.
 * With reduced motion nothing moves and everything is simply shown.
 */
export function useSiteMotion(root: RefObject<HTMLElement | null>, ids: readonly string[], mode: string) {
  const [active, setActive] = useState(ids[0])
  const [dark, setDark] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const still = reduced()
    const kills: Array<() => void> = []
    const max = () => ScrollTrigger.maxScroll(el)

    // the reveals: each block is shown once its top has come up past 90% of the box's height
    const targets = [...el.querySelectorAll<HTMLElement>('.rv:not(.in), .rv-img:not(.in), .ln:not(.in)')]
    if (still) targets.forEach((t) => t.classList.add('in'))
    else {
      const line = () => el.clientHeight * 0.9
      for (const t of targets) {
        if (topInBox(el, t) - el.scrollTop < line()) {
          t.classList.add('in') // already in view
          continue
        }
        const st = ScrollTrigger.create({
          scroller: el,
          start: () => Math.min(topInBox(el, t) - line(), Math.max(0, max() - 1)),
          end: () => max() + 1,
          onToggle: (self) => {
            if (!self.isActive) return
            t.classList.add('in')
            self.kill()
          },
        })
        kills.push(() => st.kill())
      }
    }

    // the section in view: the one that is across the line 47% of the way down the box
    for (const s of el.querySelectorAll<HTMLElement>('section[data-theme]')) {
      const start = () => topInBox(el, s) - el.clientHeight * 0.47
      const st = ScrollTrigger.create({
        scroller: el,
        start,
        end: () => start() + s.offsetHeight,
        onToggle: (self) => {
          if (!self.isActive) return
          if (ids.includes(s.id)) setActive(s.id)
          setDark(s.dataset.theme === 'dark')
        },
      })
      kills.push(() => st.kill())
    }

    // parallax and the thin progress line: on every frame of the scroll
    const par = [...el.querySelectorAll<HTMLElement>('[data-par]')]
    const tick = () => {
      const box = el.getBoundingClientRect()
      const scale = el.offsetWidth ? box.width / el.offsetWidth : 1
      const mid = box.top + box.height / 2
      setProgress(el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0)
      if (still) return
      for (const p of par) {
        const host = p.parentElement
        if (!host) continue
        const r = host.getBoundingClientRect()
        const off = r.top + r.height / 2 - mid
        if (Math.abs(off) > box.height * 1.2) continue
        p.style.transform = `translate3d(0, ${(-off / scale) * Number(p.dataset.par)}px, 0)`
      }
    }
    kills.push(onScroll(el, tick))
    tick()

    // pictures and fonts arriving change the page's length: the triggers are measured again
    let raf = 0
    const refresh = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => ScrollTrigger.refresh())
    }
    const ro = new ResizeObserver(refresh)
    const main = el.querySelector('main')
    if (main) ro.observe(main)
    document.fonts?.ready.then(refresh)

    return () => {
      kills.forEach((k) => k())
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [root, ids, mode]) // the theme swaps the pictures, so the new ones are taken in

  return { active, dark, progress }
}
