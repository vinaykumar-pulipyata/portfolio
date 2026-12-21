import { useEffect, useRef, useState, type RefObject } from 'react'
import { kits, type Kit, type Mode } from './portraits'
import Venom from './venom/Venom'

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/**
 * One illustrated figure that stays with the page: once the cover's portrait has shrunk away behind the name it takes over, and drifts down the right-hand side, swaying and tumbling a little with the
 * scroll and changing pose as the page goes on (coffee, the watch, a thumbs-up, the phone, a thought). It steps aside at the contact section, where the game is. Drawn straight to the element on each scroll frame, so the page does not re-render. With reduced
 * motion, or in a narrow window where there is no margin for it, it is not shown.
 */
export default function Floater({ root, kit, venomTo }: { root: RefObject<HTMLDivElement | null>; kit: Kit; venomTo: Mode | null }) {
  const box = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const poses = kit.moments
  const pose = useRef(0) // the pose being shown now (the same place in the other theme's list is the one it becomes)
  // While the theme is being changed the symbiote takes the figure over too, from its pose in the old outfit to the same pose in the new one. It runs
  // on its own clock (its own random growth), so it is kept here until it has finished, and not only for as long as the cover's takeover goes on.
  const [takeover, setTakeover] = useState<{ from: string; to: string } | null>(null)
  useEffect(() => {
    if (!venomTo) return
    const seen = Number.parseFloat(box.current?.style.opacity || '0') > 0.05 // there is nothing to take over while the figure is not on screen
    if (!seen) return
    const old: Mode = venomTo === 'black' ? 'white' : 'black'
    const i = pose.current
    setTakeover({ from: `/portraits/${kits[old].moments[i].id}.webp`, to: `/portraits/${kits[venomTo].moments[i].id}.webp` })
  }, [venomTo])

  useEffect(() => {
    const site = root.current
    const el = box.current
    const pic = img.current
    if (!site || !el || !pic || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const m of poses) {
      const i = new Image()
      i.src = `/portraits/${m.id}.webp`
    }
    let raf = 0
    let shown = -1
    const tick = () => {
      raf = 0
      const top = site.scrollTop
      const vh = site.clientHeight
      const range = site.scrollHeight - vh
      const p = range > 0 ? top / range : 0
      const hero = site.querySelector<HTMLElement>('#top')?.offsetHeight ?? vh
      let a = clamp((top - hero * 0.4) / (hero * 0.3)) // arrives as the cover's portrait goes behind the name and fades (Hero.tsx)
      for (const id of ['contact']) {
        const s = site.querySelector<HTMLElement>(`#${id}`)
        if (!s) continue
        const r = s.getBoundingClientRect()
        const b = site.getBoundingClientRect()
        const inView = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)
        if (inView > vh * 0.25) a = Math.min(a, clamp(1 - (inView - vh * 0.25) / (vh * 0.2)))
      }
      const idx = Math.min(poses.length - 1, Math.floor(p * poses.length))
      if (idx !== shown) {
        shown = idx
        pose.current = idx
        pic.src = `/portraits/${poses[idx].id}.webp`
        pic.width = poses[idx].w
        pic.height = poses[idx].h
        pic.alt = ''
      }
      const sway = Math.sin(top * 0.0035)
      el.style.opacity = String(a * 0.95)
      el.style.transform = `translate3d(${Math.sin(top * 0.0021) * 2.2}vw, ${50 + Math.sin(top * 0.0027) * 7}%, 0) rotate(${sway * 24 + Math.sin(top * 0.0011) * 10}deg)`
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    site.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    tick()
    return () => {
      site.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
      cancelAnimationFrame(raf)
    }
  }, [root, poses])

  return (
    <div className="floater" aria-hidden="true">
      <div className={`floater__fig${takeover ? ' floater__fig--venom' : ''}`} ref={box}>
        <img ref={img} src={`/portraits/${poses[0].id}.webp`} width={poses[0].w} height={poses[0].h} alt="" decoding="async" />
        {takeover && <Venom from={takeover.from} to={takeover.to} onMid={() => {}} onDone={() => setTakeover(null)} />}
      </div>
    </div>
  )
}
