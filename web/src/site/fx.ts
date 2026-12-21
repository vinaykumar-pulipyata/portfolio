import { animate, hover, stagger } from 'motion'

/**
 * The page's small animations, done with Motion: the reveals (text, blocks, pictures), and the hover effects. Everything that follows the scroll is
 * ScrollTrigger (see scroll.ts) which calls these when the thing comes into view. With reduced motion none of it is used (the page simply shows).
 */
const out = [0.2, 0.7, 0.2, 1] as const // the easing the page has always used for things arriving

/** Splits a heading's words into spans that can be moved on their own (once; the heading's text is static). */
function words(el: HTMLElement) {
  if (el.dataset.split) return [...el.querySelectorAll<HTMLElement>('.wd__in')]
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment()
        for (const part of (child.textContent ?? '').split(/(\s+)/)) {
          if (!part) continue
          if (/^\s+$/.test(part)) frag.append(part)
          else {
            const wd = document.createElement('span')
            wd.className = 'wd'
            const inner = document.createElement('span')
            inner.className = 'wd__in'
            inner.textContent = part
            wd.append(inner)
            frag.append(wd)
          }
        }
        child.replaceWith(frag)
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child)
    }
  }
  walk(el)
  el.dataset.split = '1'
  return [...el.querySelectorAll<HTMLElement>('.wd__in')]
}

/** Prepares a heading before it is seen: its words are split and hidden below their line, so there is no flash of the whole heading. */
export function prepareText(el: HTMLElement) {
  for (const w of words(el)) w.style.transform = 'translateY(110%)'
}

/** Shows what has come into view: a heading's words rise one after another, a block rises and fades in, a picture opens out of its clip, a line rises out of its mask. */
export function reveal(el: HTMLElement) {
  el.classList.add('in') // the end state, in the stylesheet; Motion plays the way there
  const delay = (parseFloat(el.style.transitionDelay) || 0) / 1000 // a picture can ask to come a little after its neighbour
  if (el.classList.contains('rv-img')) {
    const parts = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.tagName !== 'FIGCAPTION')
    animate(parts, { clipPath: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'] }, { duration: 1.2, ease: [0.7, 0, 0.2, 1], delay })
    const imgs = parts.flatMap((p) => (p.tagName === 'IMG' ? [p] : [...p.querySelectorAll<HTMLElement>('img')]))
    if (imgs.length) animate(imgs, { scale: [1.14, 1] }, { duration: 1.6, ease: out, delay })
    return
  }
  if (el.classList.contains('ln')) {
    const inner = el.querySelector<HTMLElement>('.ln__in')
    if (inner) animate(inner, { y: ['108%', '0%'] }, { duration: 1.1, ease: out })
    return
  }
  if (/^H[1-6]$/.test(el.tagName)) {
    const parts = words(el)
    animate(parts, { y: ['110%', '0%'], opacity: [0, 1] }, { duration: 0.9, ease: out, delay: stagger(0.06) })
    return
  }
  animate(el, { opacity: [0, 1], y: [26, 0] }, { duration: 0.9, ease: out })
}

/** Hover effects: the buttons, pills and links lift a little under the pointer and settle back; the round theme button swells. Touch does not hover, and is left out. */
export function hoverEffects(root: HTMLElement) {
  const lift = 'a.bar__pill, button.bar__pill, .btn, .bar__nav a, .bar__burger'
  const spring = { type: 'spring', stiffness: 420, damping: 24 } as const
  const stops = [
    hover([...root.querySelectorAll<HTMLElement>(lift)], (el) => {
      animate(el, { y: -2 }, spring)
      return () => animate(el, { y: 0 }, spring)
    }),
    hover([...root.querySelectorAll<HTMLElement>('.bar__theme')], (el) => {
      animate(el, { scale: 1.12 }, spring)
      return () => animate(el, { scale: 1 }, spring)
    }),
  ]
  return () => stops.forEach((s) => s())
}
