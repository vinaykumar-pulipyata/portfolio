import { useEffect, useState, type RefObject } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The page's motion, all in one place, all tied to its own scroll container:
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
    const targets = [...el.querySelectorAll<HTMLElement>('.rv:not(.in), .rv-img:not(.in), .ln:not(.in)')]
    if (still) targets.forEach((t) => t.classList.add('in'))
    const show = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.classList.add('in')
          show.unobserve(e.target)
        }),
      { root: el, threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    if (!still) targets.forEach((t) => show.observe(t))

    const spy = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          const id = (e.target as HTMLElement).id
          if (ids.includes(id)) setActive(id)
          setDark((e.target as HTMLElement).dataset.theme === 'dark')
        }),
      { root: el, rootMargin: '-45% 0px -50% 0px' },
    )
    el.querySelectorAll('section[data-theme]').forEach((s) => spy.observe(s))

    // parallax and the thin progress line: one frame callback after each scroll
    const par = [...el.querySelectorAll<HTMLElement>('[data-par]')]
    let raf = 0
    const tick = () => {
      raf = 0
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
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    tick()
    return () => {
      show.disconnect()
      spy.disconnect()
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [root, ids, mode]) // the theme swaps the pictures, so the new ones are taken in

  return { active, dark, progress }
}
