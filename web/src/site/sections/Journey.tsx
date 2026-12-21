import { useEffect, useRef, useState } from 'react'
import { about } from '../../config/about'
import { roadTextures } from '../roadTextures'
import { onScroll } from '../scroll'

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** One stop on the trail: a job (the newest first, as in the data), and then the degree. */
interface Stop {
  key: string
  when: string
  big: string
  title: string
  where: string
  points: string[]
}
const stops: Stop[] = [
  ...about.experience.map((x) => {
    const [from, to] = x.period.split(/\s[–-]\s/)
    return {
      key: `${x.company}-${x.period}`,
      when: `${from} – ${to}`,
      big: to === 'Present' ? 'Now' : (from?.slice(-4) ?? ''), // the year it began; "Now" for the job that is still going
      title: x.project ? `Project: ${x.project} — ${x.role}` : x.role,
      where: `${x.company}${x.client ? ` · for ${x.client}` : ''}${x.location ? ` · ${x.location}` : ''}`,
      points: x.points,
    }
  }),
  ...about.education.map((e) => ({ key: e.school, when: e.period, big: e.period.slice(-4), title: e.degree, where: e.school, points: [] })),
]

/**
 * The experience as a drive. The stops sit in one column, and one winding highway (asphalt, white edge lines, a dashed line down its middle) runs down the left of
 * the page beside them, swinging in toward each stop. A supercar (modelled in ../car, seen from above), drives down it as the page is scrolled, at the height of the middle of the window. The road is drawn from
 * where the stops actually are (it is measured again when anything changes size), so it follows them whatever the window or the fonts do.
 */
export default function Journey() {
  const wrap = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const car = useRef<HTMLSpanElement>(null)
  const [carSrc, setCarSrc] = useState<string | null>(null) // the car's picture, taken once from above (see ../car)

  // The car is modelled and photographed in WebGL once, when the page is idle (the three.js code is fetched then, not with the page); the page keeps the picture.
  useEffect(() => {
    if (window.innerWidth < 900) return // no road on a phone
    let dead = false
    const make = () => import('../car/renderCar').then((m) => !dead && setCarSrc(m.renderCarImage({ facing: 'down' })))
    const id = window.setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(() => void make(), { timeout: 4000 }) : void make()), 1500)
    return () => {
      dead = true
      clearTimeout(id)
    }
  }, [])

  useEffect(() => {
    const box = wrap.current
    const sv = svg.current
    const pl = car.current
    const site = box?.closest<HTMLElement>('.site')
    if (!box || !sv || !pl || !site) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // the surfaces are painted once (and kept) and handed to the patterns the road is filled with
    const tex = roadTextures()
    sv.querySelectorAll<SVGImageElement>('image[data-tex]').forEach((im) => im.setAttribute('href', tex[im.dataset.tex as keyof typeof tex]))
    let len = 0
    let bottom = 0
    let top = 0

    // the road: a smooth, winding highway down the left of the page, swinging in toward each stop and out again between them (always left of the writing)
    const draw = () => {
      const W = box.offsetWidth
      const H = box.offsetHeight
      const items = [...box.querySelectorAll<HTMLElement>('.stop')]
      if (!W || !H || items.length === 0) return
      sv.setAttribute('width', String(W))
      sv.setAttribute('height', String(H))
      sv.setAttribute('viewBox', `0 0 ${W} ${H}`)
      const far = Math.max(0.035 * W, 40)
      const near = far + Math.min(0.06 * W, 80)
      top = Math.max(0, items[0].offsetTop - 40)
      const last = items[items.length - 1]
      bottom = Math.min(H, last.offsetTop + last.offsetHeight + 100)
      const pts = [{ x: far, y: top }]
      items.forEach((el, i) => {
        pts.push({ x: near, y: el.offsetTop + 46 })
        const next = items[i + 1]
        pts.push({ x: far, y: next ? (el.offsetTop + el.offsetHeight + next.offsetTop) / 2 : bottom })
      })
      // each piece leaves and arrives going straight down, so the pieces join into one smooth curve
      let d = `M${pts[0].x} ${pts[0].y}`
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        const mid = (a.y + b.y) / 2
        d += `C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.y}`
      }
      const centre = sv.querySelector<SVGPathElement>('[data-l="centre"]')!
      centre.setAttribute('d', d)
      len = centre.getTotalLength()

      // The road's own measure: a point on the centre line every 4 px, with the normal there. Every layer below is built from these, so each one is the same curve
      // moved sideways (the edge lines, the wheel tracks, the verges) and they all stay parallel round every bend.
      const S: { x: number; y: number; nx: number; ny: number }[] = []
      for (let at = 0; at <= len + 4; at += 4) {
        const t = Math.min(at, len)
        const p = centre.getPointAtLength(t)
        const q = centre.getPointAtLength(Math.min(len, t + 1))
        const r = centre.getPointAtLength(Math.max(0, t - 1))
        const L = Math.hypot(q.x - r.x, q.y - r.y) || 1
        S.push({ x: p.x, y: p.y, nx: -(q.y - r.y) / L, ny: (q.x - r.x) / L })
      }
      const N = S.length
      const at = (i: number, dx: number) => `${(S[i].x + S[i].nx * dx).toFixed(1)} ${(S[i].y + S[i].ny * dx).toFixed(1)}`
      /** A line at the sideways distance dx (a number, or a function of the sample), over the samples i0..i1. */
      const lane = (dx: number | ((i: number) => number), i0 = 0, i1 = N - 1) => {
        let o = ''
        for (let i = i0; i <= i1; i++) o += `${i === i0 ? 'M' : 'L'}${at(i, typeof dx === 'number' ? dx : dx(i))}`
        return o
      }
      /** The band between two sideways distances, over the samples i0..i1, closed. */
      const band = (from: number | ((i: number) => number), to: number | ((i: number) => number), i0 = 0, i1 = N - 1) => {
        let o = lane(from, i0, i1)
        for (let i = i1; i >= i0; i--) o += `L${at(i, typeof to === 'number' ? to : to(i))}`
        return `${o}Z`
      }
      // a slow, irregular wobble along the road (no two stretches the same, the same road every time): a few sines at unrelated rates
      const wob = (i: number, k: number) => (Math.sin(i * 0.071 + k * 1.7) + 0.6 * Math.sin(i * 0.19 + k * 4.1) + 0.35 * Math.sin(i * 0.53 + k * 2.3)) / 1.95
      const set = (name: string, value: string) => sv.querySelector(`[data-l="${name}"]`)?.setAttribute('d', value)

      const HW = 21 // half the tarmac
      const hw = (i: number, k: number) => HW + 0.25 * wob(i, k) // the tarmac's edge is never quite a ruled line
      const gravel = (i: number, k: number) => hw(i, k) + 4.5 + 1.6 * wob(i, k + 3) // the gravel shoulder, wider here, narrower there
      const grassEnd = (i: number, k: number) => 30 + 2.2 * wob(i, k + 7) + 0.8 * wob(i * 3, k + 9)

      // the environment, the shoulders and the tarmac, from the outside in
      set('shadow1', lane(0))
      set('shadow2', lane(0))
      set('grass', band((i) => -grassEnd(i, 1), (i) => grassEnd(i, 2)))
      const side = (inner: (i: number, k: number) => number, outer: (i: number, k: number) => number) => band((i) => -outer(i, 1), (i) => -inner(i, 1)) + band((i) => inner(i, 2), (i) => outer(i, 2))
      set('grass-ao1', side((i, k) => gravel(i, k) + 0.4, (i, k) => gravel(i, k) + 2))
      set('grass-ao2', side((i, k) => gravel(i, k) + 0.4, (i, k) => gravel(i, k) + 5))
      set('gravel', side(hw, gravel))
      set('gravel-dust', side((i, k) => hw(i, k) + 0.3, (i, k) => hw(i, k) + 1.7))
      set('asphalt', band((i) => -hw(i, 1), (i) => hw(i, 2)))
      // light on the tarmac: a little lift down the middle, the edges falling away
      set('sheen1', lane(0))
      set('sheen2', lane(0))
      set('edge-shade1', side((i, k) => hw(i, k) - 2, hw))
      set('edge-shade2', side((i, k) => hw(i, k) - 5.5, hw))

      // wear: the two wheel tracks of each lane, a few repairs, a couple of tar seams
      for (const [k, dx] of [-14.4, -6.7, 6.7, 14.4].entries()) set(`track${k}`, lane(dx))
      const patches: [number, number, number, number][] = [
        [0.13, 15, -18, -2],
        [0.36, 11, 2, 17.5],
        [0.57, 19, -17.5, -5.5],
        [0.79, 12, 4, 18],
      ]
      patches.forEach(([f, n, a, b], k) => {
        const i0 = Math.min(N - 2 - n, Math.floor(f * N))
        const i1 = i0 + n
        set(`patch${k}`, band((i) => a + 0.5 * wob(i, 20 + k), (i) => b + 0.5 * wob(i, 30 + k), i0, i1))
      })
      set('seam0', lane((i) => -9 + 0.6 * wob(i, 40), Math.floor(0.22 * N), Math.floor(0.31 * N)))
      set('seam1', lane((i) => 8 + 0.6 * wob(i, 41), Math.floor(0.64 * N), Math.floor(0.75 * N)))

      // the paint: an edge line each side, and the dashes down the middle
      set('edge0', lane(-19.6))
      set('edge1', lane(19.6))
      set('edge-wear0', lane(-19.6))
      set('edge-wear1', lane(19.6))
      set('dash', d)
      set('dash-wear', d)
    }

    // ---- the car ----
    const centreLine = () => sv.querySelector<SVGPathElement>('[data-l="centre"]')!
    /** The point of the road at height y (the road goes only downward, so it is found by halving), and the way it goes there. */
    const onRoad = (y: number) => {
      const road = centreLine()
      let lo = 0
      let hi = len
      for (let i = 0; i < 18; i++) {
        const m = (lo + hi) / 2
        if (road.getPointAtLength(m).y < y) lo = m
        else hi = m
      }
      const p = road.getPointAtLength(hi)
      const a = road.getPointAtLength(Math.max(0, hi - 3))
      const b = road.getPointAtLength(Math.min(len, hi + 3))
      const tx = b.x - a.x
      const ty = b.y - a.y
      return { x: p.x, y: p.y, tx, ty, L: Math.hypot(tx, ty) || 1 }
    }
    // the car: at the height of the middle of the window, in the right-hand lane, turned the way the road goes there (seen from above, so it simply turns); it stops 30px
    // above the end of the road
    const drive = () => {
      if (!len || !centreLine()) return
      const f = box.getBoundingClientRect().height / box.offsetHeight || 1 // the page may be scaled to fit the window
      const s = site.getBoundingClientRect()
      const middle = (s.top + s.height * 0.55 - box.getBoundingClientRect().top) / f
      const r = onRoad(clamp(middle, top, bottom - 30))
      const angle = (Math.atan2(r.ty, r.tx) * 180) / Math.PI - 90 // the picture has the car's nose pointing down
      const lane = 10.5
      pl.style.transform = `translate(${r.x + (r.ty / r.L) * lane}px, ${r.y - (r.tx / r.L) * lane}px) translate(-50%, -50%) rotate(${angle}deg)`
      pl.style.opacity = middle > top - 40 ? '1' : '0' // it stays in view at the end of the road
    }

    const measure = () => {
      draw()
      drive()
    }
    measure()
    document.fonts?.ready.then(measure)
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    window.addEventListener('resize', measure)
    const stopScroll = still ? undefined : onScroll(site, drive) // the car drives on every frame of the scroll
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
      stopScroll?.()
    }
  }, [])

  return (
    <section className="journey" id="journey" data-theme="light" aria-labelledby="journey-h">
      <header className="journey__head">
        <p className="label rv">Work &amp; story</p>
        <h2 className="rv" id="journey-h">
          Experience
        </h2>
      </header>

      <div className="trail" ref={wrap}>
        <svg className="trail__line" ref={svg} aria-hidden="true">
          <defs>
            {/* the three surfaces: tiles painted once (roadTextures.ts), repeated inside whatever shape they fill */}
            <pattern id="road-asphalt" patternUnits="userSpaceOnUse" width="180" height="180">
              <image data-tex="asphalt" width="180" height="180" />
            </pattern>
            <pattern id="road-grass" patternUnits="userSpaceOnUse" width="180" height="180">
              <image data-tex="grass" width="180" height="180" />
            </pattern>
            <pattern id="road-gravel" patternUnits="userSpaceOnUse" width="90" height="90">
              <image data-tex="gravel" width="90" height="90" />
            </pattern>
          </defs>
          {/* the road is lying on the ground: a faint shadow round it */}
          <path data-l="shadow1" fill="none" stroke="#0b0d08" strokeOpacity="0.05" strokeWidth="64" transform="translate(0.9 1.4)" />
          <path data-l="shadow2" fill="none" stroke="#0b0d08" strokeOpacity="0.07" strokeWidth="61" transform="translate(0.6 1)" />
          <path data-l="grass" fill="url(#road-grass)" />
          <path data-l="grass-ao2" fill="#1f2614" fillOpacity="0.06" />
          <path data-l="grass-ao1" fill="#1f2614" fillOpacity="0.1" />
          <path data-l="gravel" fill="url(#road-gravel)" />
          <path data-l="gravel-dust" fill="#c9c2b0" fillOpacity="0.16" />
          <path data-l="asphalt" fill="url(#road-asphalt)" />
          <path data-l="sheen1" fill="none" stroke="#9aa1b4" strokeOpacity="0.05" strokeWidth="31" />
          <path data-l="sheen2" fill="none" stroke="#b7bdcc" strokeOpacity="0.05" strokeWidth="14" />
          <path data-l="edge-shade2" fill="#07080a" fillOpacity="0.05" />
          <path data-l="edge-shade1" fill="#07080a" fillOpacity="0.09" />
          {/* wear: the tracks the tyres have polished, the repairs, the tar seams */}
          <path data-l="track0" fill="none" stroke="#000" strokeOpacity="0.075" strokeWidth="3.5" strokeDasharray="310 26 140 44 420 18" />
          <path data-l="track1" fill="none" stroke="#000" strokeOpacity="0.085" strokeWidth="3.5" strokeDasharray="520 30 210 22 90 40" />
          <path data-l="track2" fill="none" stroke="#000" strokeOpacity="0.085" strokeWidth="3.5" strokeDasharray="260 36 480 20 150 50" />
          <path data-l="track3" fill="none" stroke="#000" strokeOpacity="0.075" strokeWidth="3.5" strokeDasharray="400 24 120 52 330 16" />
          {[0, 1, 2, 3].map((k) => (
            <path key={k} data-l={`patch${k}`} fill="#25272c" fillOpacity="0.6" stroke="#121316" strokeOpacity="0.45" strokeWidth="0.7" strokeLinejoin="round" />
          ))}
          <path data-l="seam0" fill="none" stroke="#0b0c0e" strokeOpacity="0.3" strokeWidth="0.9" strokeLinecap="round" />
          <path data-l="seam1" fill="none" stroke="#0b0c0e" strokeOpacity="0.3" strokeWidth="0.9" strokeLinecap="round" />
          {/* the paint: warm white edge lines, amber dashes; each with the wear of passing tyres over it, so it is paint on tarmac and not a graphic on top of it */}
          <path data-l="edge0" fill="none" stroke="#e8e7df" strokeOpacity="0.93" strokeWidth="1.1" />
          <path data-l="edge1" fill="none" stroke="#e8e7df" strokeOpacity="0.93" strokeWidth="1.1" />
          <path data-l="edge-wear0" fill="none" stroke="url(#road-asphalt)" strokeOpacity="0.5" strokeWidth="1.25" strokeDasharray="3 41 2 29 4 61 1.5 23" />
          <path data-l="edge-wear1" fill="none" stroke="url(#road-asphalt)" strokeOpacity="0.5" strokeWidth="1.25" strokeDasharray="2 33 4 57 1.5 26 3 47" />
          <path data-l="dash" fill="none" stroke="#e5b94b" strokeOpacity="0.95" strokeWidth="1.4" strokeDasharray="15 27" />
          <path data-l="dash-wear" fill="none" stroke="url(#road-asphalt)" strokeOpacity="0.55" strokeWidth="1.55" strokeDasharray="1.2 7 0.8 11 1.6 5 0.6 14" />
          {/* the centre line itself, unpainted: the car is placed along it */}
          <path data-l="centre" fill="none" stroke="none" />
        </svg>
        <span className="trail__car" ref={car} aria-hidden="true">
          {carSrc && <img src={carSrc} alt="" width={44} height={81} draggable={false} />}
        </span>
        <ol className="stops">
          {stops.map((x) => (
            <li key={x.key} className="stop rv">
              <p className="stop__when">
                <span>{x.big}</span>
                <small>{x.when}</small>
              </p>
              <h3>{x.title}</h3>
              <p className="stop__where">{x.where}</p>
              {x.points.length > 0 && (
                <ul>
                  {x.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
