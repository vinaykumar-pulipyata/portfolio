/**
 * The road's surfaces, painted once as small seamless tiles on a canvas and then kept (a module-level cache): asphalt, the gravel of the shoulder, and the grass
 * beyond it. Journey.tsx lays them as SVG patterns inside shapes that follow the road, so the grain is always clipped to the road and never runs outside it.
 * Nothing here runs again on a resize or a scroll: the tiles are made on first use, and are the only cost.
 *
 * A fixed seed makes every visit the same road. Each tile is seamless: whatever is drawn near an edge is drawn again on the far side.
 */

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Draws `paint` at (x, y) and again wherever it spills over an edge of the tile, so that the tile repeats without a seam. */
function wrapped(size: number, x: number, y: number, reach: number, paint: (x: number, y: number) => void) {
  for (const dx of [-size, 0, size]) {
    if (dx < 0 && x > reach) continue
    if (dx > 0 && x < size - reach) continue
    for (const dy of [-size, 0, size]) {
      if (dy < 0 && y > reach) continue
      if (dy > 0 && y < size - reach) continue
      paint(x + dx, y + dy)
    }
  }
}

function tile(size: number, seed: number, make: (c: CanvasRenderingContext2D, r: () => number, put: (x: number, y: number, reach: number, f: (x: number, y: number) => void) => void) => void, mime = 'image/jpeg') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  if (!c) return ''
  const r = rng(seed)
  make(c, r, (x, y, reach, f) => wrapped(size, x, y, reach, f))
  return canvas.toDataURL(mime, 0.9)
}

const pick = <T,>(r: () => number, list: T[]) => list[Math.floor(r() * list.length)]

/** Soft round blotch of a colour, for the slow variation in tone that no grain gives. */
function blotch(c: CanvasRenderingContext2D, x: number, y: number, rad: number, colour: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, rad)
  g.addColorStop(0, colour)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, rad, 0, Math.PI * 2)
  c.fill()
}

function asphalt() {
  const S = 512 // shown at 256: twice the pixels, so it is sharp on a dense screen
  return tile(S, 11, (c, r, put) => {
    c.fillStyle = '#34363c'
    c.fillRect(0, 0, S, S)
    // slow tonal drift: patches a little paler and a little darker, none of them obvious
    for (let i = 0; i < 46; i++) {
      const colour = r() < 0.5 ? 'rgba(86,90,100,0.07)' : 'rgba(10,11,14,0.1)'
      const rad = 50 + r() * 110
      put(r() * S, r() * S, rad, (x, y) => blotch(c, x, y, rad, colour))
    }
    // the bitumen's own sheen, in faint long streaks along the grain of the rolling
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(120,126,140,${0.025 + r() * 0.03})`
      c.lineWidth = 2 + r() * 4
      const x = r() * S
      const y = r() * S
      const len = 40 + r() * 90
      put(x, y, len, (px, py) => {
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(px + (r() - 0.5) * 10, py + len)
        c.stroke()
      })
    }
    // the aggregate: fine grains, pale and dark, in the thousands
    const pale = ['#4c4f58', '#5a5d66', '#464952', '#62656e']
    const dark = ['#1d1e22', '#25262a', '#17181b', '#2a2b30']
    for (let i = 0; i < 9500; i++) {
      const light = r() < 0.52
      const size = 0.5 + r() * (light ? 1.3 : 1.6)
      c.globalAlpha = 0.22 + r() * 0.5
      c.fillStyle = pick(r, light ? pale : dark)
      const x = r() * S
      const y = r() * S
      put(x, y, 3, (px, py) => {
        c.beginPath()
        c.ellipse(px, py, size, size * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2)
        c.fill()
      })
    }
    // a few larger stones, paler, standing proud of the tar
    for (let i = 0; i < 520; i++) {
      c.globalAlpha = 0.18 + r() * 0.3
      c.fillStyle = pick(r, ['#6e7179', '#5f626a', '#77797f'])
      const x = r() * S
      const y = r() * S
      const size = 1.6 + r() * 1.7
      put(x, y, 4, (px, py) => {
        c.beginPath()
        c.ellipse(px, py, size, size * 0.75, r() * Math.PI, 0, Math.PI * 2)
        c.fill()
      })
    }
    // hair-fine marks, very faint
    c.globalAlpha = 1
    for (let i = 0; i < 14; i++) {
      c.strokeStyle = `rgba(8,9,11,${0.06 + r() * 0.07})`
      c.lineWidth = 0.7
      const x = r() * S
      const y = r() * S
      const dx = (r() - 0.5) * 60
      const dy = (r() - 0.5) * 18
      put(x, y, 40, (px, py) => {
        c.beginPath()
        c.moveTo(px, py)
        c.quadraticCurveTo(px + dx / 2, py + dy + 4, px + dx, py + dy)
        c.stroke()
      })
    }
  })
}

function grass() {
  const S = 512
  return tile(S, 29, (c, r, put) => {
    c.fillStyle = '#7c8a5e'
    c.fillRect(0, 0, S, S)
    // large soft variation: darker hollows, paler dry patches
    for (let i = 0; i < 60; i++) {
      const colour = r() < 0.55 ? 'rgba(88,102,64,0.34)' : 'rgba(150,160,112,0.26)'
      const rad = 34 + r() * 100
      put(r() * S, r() * S, rad, (x, y) => blotch(c, x, y, rad, colour))
    }
    // the blades: thousands of short strokes in three greens
    const greens = ['#68764e', '#84916a', '#738256', '#5f6c46', '#8e9a72', '#7a8a58']
    c.lineCap = 'round'
    for (let i = 0; i < 16000; i++) {
      c.strokeStyle = pick(r, greens)
      c.globalAlpha = 0.35 + r() * 0.5
      c.lineWidth = 0.6 + r() * 0.9
      const x = r() * S
      const y = r() * S
      const a = -Math.PI / 2 + (r() - 0.5) * 1.5
      const len = 3 + r() * 7
      put(x, y, 10, (px, py) => {
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len)
        c.stroke()
      })
    }
    // the odd dry stalk and bare crumb of earth
    for (let i = 0; i < 260; i++) {
      c.globalAlpha = 0.25 + r() * 0.3
      c.fillStyle = pick(r, ['#a09a76', '#6b5f45', '#8a7f5c'])
      put(r() * S, r() * S, 3, (x, y) => c.fillRect(x, y, 1 + r() * 1.6, 1 + r() * 1.4))
    }
  })
}

function gravel() {
  const S = 256
  return tile(S, 47, (c, r, put) => {
    c.fillStyle = '#7b756a'
    c.fillRect(0, 0, S, S)
    for (let i = 0; i < 24; i++) {
      const colour = r() < 0.5 ? 'rgba(60,56,48,0.16)' : 'rgba(176,170,156,0.14)'
      const rad = 20 + r() * 50
      put(r() * S, r() * S, rad, (x, y) => blotch(c, x, y, rad, colour))
    }
    // stones: grey, brown and bone, each with a darker side so it stands off the ground
    const stones = ['#9b9589', '#6c665c', '#8c8579', '#5d584f', '#a8a296', '#7d7366']
    for (let i = 0; i < 2300; i++) {
      const size = 0.7 + r() * 2.1
      const x = r() * S
      const y = r() * S
      const colour = pick(r, stones)
      const turn = r() * Math.PI
      put(x, y, 4, (px, py) => {
        c.globalAlpha = 0.35
        c.fillStyle = '#2b2822'
        c.beginPath()
        c.ellipse(px + 0.5, py + 0.6, size, size * 0.72, turn, 0, Math.PI * 2)
        c.fill()
        c.globalAlpha = 0.55 + r() * 0.4
        c.fillStyle = colour
        c.beginPath()
        c.ellipse(px, py, size, size * 0.72, turn, 0, Math.PI * 2)
        c.fill()
      })
    }
  })
}

export interface RoadTextures {
  asphalt: string
  grass: string
  gravel: string
}
let cache: RoadTextures | null = null
/** The three tiles as image addresses; painted the first time they are asked for and kept. */
export function roadTextures(): RoadTextures {
  return (cache ??= { asphalt: asphalt(), grass: grass(), gravel: gravel() })
}