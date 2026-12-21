import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * The page's scrolling, in one place. The page scrolls inside its own box (`.site`), not the window, so:
 *  - Lenis smooths the wheel and trackpad on that box (touch keeps the phone's own momentum: it is already smooth there, and driving it by script is worse);
 *  - GSAP's ScrollTrigger watches that same box, and every part of the page that follows the scroll (the reveals, the section in view, the parallax, the cover's
 *    portrait, the small figure, the road and the car) is a ScrollTrigger on it. Lenis hands each of its frames to ScrollTrigger, and GSAP's ticker drives Lenis.
 * With reduced motion Lenis is not started (the page scrolls as the browser does it) and the reveals are simply shown (see useSiteMotion).
 */
let lenis: Lenis | null = null

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Starts the smooth scrolling on the page's box; returns what stops it. */
export function startSmoothScroll(wrapper: HTMLElement) {
  if (reduced()) return () => {}
  const l = new Lenis({ wrapper, content: wrapper, lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false })
  lenis = l
  l.on('scroll', ScrollTrigger.update)
  const frame = (time: number) => l.raf(time * 1000)
  gsap.ticker.add(frame)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(frame)
    l.destroy()
    if (lenis === l) lenis = null
  }
}

/** Scrolls the page's box to `top` (in its own pixels): smoothly (by Lenis) when it is running, at once when not. */
export function scrollToTop(box: HTMLElement, top: number) {
  if (lenis) lenis.scrollTo(top, { duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) })
  else box.scrollTo({ top, behavior: 'auto' })
}

/** Calls `on` each time the box scrolls (once per frame, with Lenis' smoothed position): a ScrollTrigger over the whole of its length. Returns what stops it. */
export function onScroll(box: HTMLElement, on: (scrollTop: number) => void) {
  const st = ScrollTrigger.create({ scroller: box, start: 0, end: () => ScrollTrigger.maxScroll(box), onUpdate: (self) => on(self.scroll()) })
  return () => st.kill()
}

/** Where `el`'s top is in the box's scrolled content (the box's own pixels: the page may be scaled to fit a window, which getBoundingClientRect does not undo). */
export function topInBox(box: HTMLElement, el: Element) {
  const b = box.getBoundingClientRect()
  const scale = box.offsetWidth ? b.width / box.offsetWidth : 1
  return (el.getBoundingClientRect().top - b.top) / scale + box.scrollTop
}

export { ScrollTrigger }
