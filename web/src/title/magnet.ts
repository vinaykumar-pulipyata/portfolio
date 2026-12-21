// Magnetic letters. Each letter is its own small physical object: the pointer (a mouse, or a finger) carries an invisible field that pushes the
// letters near it away, the closer the harder, and a spring (with a little overshoot) brings each one home when the field moves on.
//
// Everything happens outside React: one requestAnimationFrame loop moves the letters by setting a transform on each, and it stops by itself
// when every letter is back where it belongs. The letters are only moved, never scaled, rotated, blurred or faded; the glow around a letter
// (a text shadow, the --g variable) brightens a little as the pointer comes near.

/** How far the field reaches and how hard it pushes, as multiples of the letters' size (their font size). */
const REACH = 2.6
const PUSH = 0.7
/** Spring: stiffness and damping (mass 1) vary a little from letter to letter, so neighbours answer with a slight stagger. About 0.5 of critical damping: one or two soft swings. */
const STIFFNESS = 150
const DAMPING = 12
/** Under these a letter is at rest: it is put exactly at home. */
const EPS_POS = 0.04
const EPS_VEL = 0.04

interface Letter {
  el: HTMLElement
  rx: number // where it rests, in the title's own pixels
  ry: number
  x: number // how far it is from there
  y: number
  vx: number
  vy: number
  k: number
  c: number
  g: number // glow, 0 to 1
  gShown: number
}

export function startMagnet(root: HTMLElement, letters: HTMLElement[]) {
  const ls: Letter[] = letters.map((el, i) => ({
    el,
    rx: 0,
    ry: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    k: STIFFNESS + ((i * 37) % 41),
    c: DAMPING + ((i * 13) % 5) * 0.5,
    g: 0,
    gShown: 0,
  }))
  let scale = 1 // how much the title is scaled on screen
  let size = 64 // the letters' size in the title's pixels
  const pointer = { x: 0, y: 0, active: false }
  let raf = 0
  let last = 0

  /** Where each letter rests, measured from the title's own corner, so the title moving or scaling does not matter. */
  const measure = () => {
    const box = root.getBoundingClientRect()
    scale = root.offsetWidth ? box.width / root.offsetWidth : 1
    size = parseFloat(getComputedStyle(letters[0]).fontSize) || 64
    for (const l of ls) {
      const r = l.el.getBoundingClientRect()
      l.rx = (r.left + r.width / 2 - box.left) / scale - l.x
      l.ry = (r.top + r.height / 2 - box.top) / scale - l.y
    }
  }

  const place = (l: Letter) => {
    l.el.style.transform = `translate3d(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px, 0)`
    if (Math.abs(l.g - l.gShown) > 0.01 || (l.g === 0 && l.gShown !== 0)) {
      l.gShown = l.g
      l.el.style.setProperty('--g', l.g.toFixed(3))
    }
  }

  const frame = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000) || 0.016
    last = now
    const reach = size * REACH
    const push = size * PUSH
    let moving = false
    for (const l of ls) {
      // where the field wants this letter to be: straight away from the pointer, by an amount that grows smoothly as it comes closer
      let tx = 0
      let ty = 0
      let tg = 0
      if (pointer.active) {
        const dx = l.rx - pointer.x
        const dy = l.ry - pointer.y
        const d = Math.hypot(dx, dy)
        if (d < reach) {
          const t = 1 - d / reach
          const f = t * t * (3 - 2 * t) // smooth at both ends: no edge to the field, and no sudden start
          const ux = d > 0.001 ? dx / d : 0
          const uy = d > 0.001 ? dy / d : -1
          tx = ux * push * f
          ty = uy * push * f
          tg = f
        }
      }
      // the spring, in two small steps so it stays stable when the frame is slow
      const h = dt / 2
      for (let s = 0; s < 2; s++) {
        l.vx += (l.k * (tx - l.x) - l.c * l.vx) * h
        l.vy += (l.k * (ty - l.y) - l.c * l.vy) * h
        l.x += l.vx * h
        l.y += l.vy * h
      }
      l.g += (tg - l.g) * Math.min(1, dt * 9)
      const still = tx === 0 && ty === 0 && Math.abs(l.x) < EPS_POS && Math.abs(l.y) < EPS_POS && Math.abs(l.vx) < EPS_VEL && Math.abs(l.vy) < EPS_VEL
      if (still) {
        l.x = l.y = l.vx = l.vy = 0
        if (l.g < 0.01) l.g = 0
      } else moving = true
      if (l.g !== 0) moving = true
      place(l)
    }
    raf = moving || pointer.active ? requestAnimationFrame(frame) : 0
  }
  const wake = () => {
    if (!raf) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  const aim = (e: PointerEvent) => {
    const box = root.getBoundingClientRect()
    pointer.x = (e.clientX - box.left) / scale
    pointer.y = (e.clientY - box.top) / scale
    pointer.active = true
    wake()
  }
  const release = () => {
    pointer.active = false
    wake()
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') release() // a finger lifted: the field goes with it (a mouse's stays where it is)
  }
  const onLeaveWindow = (e: MouseEvent) => {
    if (!e.relatedTarget) release()
  }

  measure()
  const ro = new ResizeObserver(() => {
    measure()
    wake()
  })
  ro.observe(root)
  window.addEventListener('pointermove', aim)
  window.addEventListener('pointerdown', aim)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)
  document.addEventListener('mouseout', onLeaveWindow)

  return {
    /** Let go of the field: the letters return home. */
    release,
    /** Measure the resting places again (the fonts may have loaded, the layout may have changed). */
    measure,
    stop() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', aim)
      window.removeEventListener('pointerdown', aim)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
      document.removeEventListener('mouseout', onLeaveWindow)
      for (const l of ls) {
        l.el.style.transform = ''
        l.el.style.removeProperty('--g')
      }
    },
  }
}
