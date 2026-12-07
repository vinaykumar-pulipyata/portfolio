import * as THREE from 'three'
import { canvas, seeded } from '../../shared/canvas'

// Procedural surfaces for the display: every one is drawn in code (colour and bump together, so the grain and the
// relief agree), nothing is downloaded.

interface Maps {
  map: THREE.CanvasTexture
  bump: THREE.CanvasTexture
}

function pair(color: HTMLCanvasElement, bump: HTMLCanvasElement, repeat?: [number, number]): Maps {
  const map = new THREE.CanvasTexture(color)
  map.colorSpace = THREE.SRGBColorSpace
  const b = new THREE.CanvasTexture(bump)
  for (const t of [map, b]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (repeat) t.repeat.set(...repeat)
  }
  return { map, bump: b }
}

const make = (w: number, h = w) => {
  const c = canvas(w, h)
  return { c, g: c.getContext('2d')! }
}

/** Planks laid in horizontal rows: each plank its own tone, with grain, a dark seam, butt joints and nail heads. */
export function plankTexture(opts: { rows: number; base: [number, number, number]; vary: number; seed: number; nails?: boolean; size?: number }): Maps {
  const N = opts.size ?? 512
  const col = make(N)
  const bmp = make(N)
  const rand = seeded(opts.seed)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  const rowH = N / opts.rows
  for (let r = 0; r < opts.rows; r++) {
    let x = -rand() * N * 0.5
    while (x < N) {
      const len = N * (0.45 + rand() * 0.5)
      const k = 1 + (rand() - 0.5) * opts.vary
      col.g.fillStyle = `rgb(${Math.round(opts.base[0] * k)},${Math.round(opts.base[1] * k)},${Math.round(opts.base[2] * k)})`
      col.g.fillRect(x, r * rowH, len, rowH)
      // grain: long fine streaks along the plank, darker and lighter
      for (let i = 0; i < 26; i++) {
        const y = r * rowH + rand() * rowH
        col.g.strokeStyle = rand() < 0.6 ? `rgba(30,18,8,${0.05 + rand() * 0.14})` : `rgba(255,225,170,${0.03 + rand() * 0.07})`
        col.g.lineWidth = 0.5 + rand() * 1.4
        col.g.beginPath()
        col.g.moveTo(x, y)
        col.g.bezierCurveTo(x + len * 0.3, y + (rand() - 0.5) * 3, x + len * 0.7, y + (rand() - 0.5) * 3, x + len, y + (rand() - 0.5) * 2)
        col.g.stroke()
        bmp.g.strokeStyle = `rgba(${rand() < 0.5 ? 60 : 200},${rand() < 0.5 ? 60 : 200},${rand() < 0.5 ? 60 : 200},0.2)`
        bmp.g.lineWidth = 0.6
        bmp.g.beginPath()
        bmp.g.moveTo(x, y)
        bmp.g.lineTo(x + len, y + (rand() - 0.5) * 2)
        bmp.g.stroke()
      }
      // a knot now and then
      if (rand() < 0.25) {
        const kx = x + len * (0.2 + 0.6 * rand())
        const ky = r * rowH + rowH * (0.3 + 0.4 * rand())
        const gr = col.g.createRadialGradient(kx, ky, 0, kx, ky, 9)
        gr.addColorStop(0, 'rgba(25,14,6,0.7)')
        gr.addColorStop(1, 'rgba(25,14,6,0)')
        col.g.fillStyle = gr
        col.g.fillRect(kx - 10, ky - 10, 20, 20)
      }
      // the butt joint at the plank's end: a dark gap, deep in the bump
      col.g.fillStyle = 'rgba(10,6,3,0.85)'
      col.g.fillRect(x + len - 1.5, r * rowH, 2.5, rowH)
      bmp.g.fillStyle = 'rgba(0,0,0,0.9)'
      bmp.g.fillRect(x + len - 1.5, r * rowH, 2.5, rowH)
      if (opts.nails) {
        for (const nx of [x + 7, x + len - 8]) {
          col.g.fillStyle = 'rgba(20,16,12,0.9)'
          col.g.beginPath()
          col.g.arc(nx, r * rowH + rowH / 2, 1.8, 0, Math.PI * 2)
          col.g.fill()
        }
      }
      x += len
    }
    // the seam between rows
    col.g.fillStyle = 'rgba(8,5,2,0.9)'
    col.g.fillRect(0, r * rowH, N, 2)
    bmp.g.fillStyle = 'rgba(0,0,0,0.9)'
    bmp.g.fillRect(0, r * rowH, N, 2.5)
  }
  // weathering: broad stains and a salt-white edge
  for (let i = 0; i < 24; i++) {
    const x = rand() * N
    const y = rand() * N
    const r = 25 + rand() * 60
    const gr = col.g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, rand() < 0.5 ? 'rgba(10,6,2,0.14)' : 'rgba(200,180,140,0.07)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    col.g.fillStyle = gr
    col.g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  return pair(col.c, bmp.c)
}

/** Dark, fine, straight grain along the length (for masts, yards, rails and carved wood). Runs along v on a cylinder. */
export function spartexture(seed: number, base: [number, number, number]): Maps {
  const N = 256
  const col = make(N)
  const bmp = make(N)
  const rand = seeded(seed)
  col.g.fillStyle = `rgb(${base.join(',')})`
  col.g.fillRect(0, 0, N, N)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  for (let i = 0; i < 160; i++) {
    const x = rand() * N
    col.g.strokeStyle = rand() < 0.6 ? `rgba(15,8,3,${0.1 + rand() * 0.2})` : `rgba(200,160,110,${0.05 + rand() * 0.1})`
    col.g.lineWidth = 0.6 + rand() * 2
    col.g.beginPath()
    col.g.moveTo(x, 0)
    col.g.bezierCurveTo(x + (rand() - 0.5) * 8, N * 0.33, x + (rand() - 0.5) * 8, N * 0.66, x + (rand() - 0.5) * 5, N)
    col.g.stroke()
    bmp.g.strokeStyle = `rgba(${rand() < 0.5 ? 50 : 210},${rand() < 0.5 ? 50 : 210},${rand() < 0.5 ? 50 : 210},0.25)`
    bmp.g.lineWidth = 0.8
    bmp.g.beginPath()
    bmp.g.moveTo(x, 0)
    bmp.g.lineTo(x + (rand() - 0.5) * 4, N)
    bmp.g.stroke()
  }
  return pair(col.c, bmp.c)
}

/** Aged canvas: a plain weave, panel seams with stitching, horizontal reef bands, dirt, and a darker edge. */
export function sailTexture(): Maps {
  const N = 512
  const col = make(N)
  const bmp = make(N)
  const rand = seeded(61)
  col.g.fillStyle = '#d8ccae'
  col.g.fillRect(0, 0, N, N)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  // the weave: fine horizontal and vertical threads
  for (let i = 0; i < N; i += 2) {
    col.g.fillStyle = `rgba(90,70,40,${0.05 + rand() * 0.05})`
    col.g.fillRect(i, 0, 1, N)
    col.g.fillRect(0, i, N, 1)
    bmp.g.fillStyle = `rgba(${rand() < 0.5 ? 70 : 190},${rand() < 0.5 ? 70 : 190},${rand() < 0.5 ? 70 : 190},0.35)`
    bmp.g.fillRect(i, 0, 1, N)
    bmp.g.fillRect(0, i, N, 1)
  }
  // vertical panel seams every eighth, doubled stitching either side, horizontal reef bands
  for (let k = 0; k <= 8; k++) {
    const x = (k / 8) * N
    col.g.fillStyle = 'rgba(70,50,28,0.35)'
    col.g.fillRect(x - 1, 0, 2, N)
    bmp.g.fillStyle = 'rgba(30,30,30,0.7)'
    bmp.g.fillRect(x - 1.5, 0, 3, N)
    for (const dx of [-5, 5]) {
      col.g.strokeStyle = 'rgba(60,45,25,0.55)'
      col.g.lineWidth = 1
      col.g.setLineDash([5, 4])
      col.g.beginPath()
      col.g.moveTo(x + dx, 0)
      col.g.lineTo(x + dx, N)
      col.g.stroke()
    }
  }
  col.g.setLineDash([])
  for (const f of [0.22, 0.58]) {
    col.g.fillStyle = 'rgba(70,50,28,0.3)'
    col.g.fillRect(0, f * N - 4, N, 8)
    col.g.fillStyle = 'rgba(70,50,28,0.7)'
    for (let x = 12; x < N; x += 28) col.g.fillRect(x, f * N - 14, 3, 28) // reef points
  }
  // dirt: dark at the foot and the edges, blotches, brown stains
  const foot = col.g.createLinearGradient(0, N * 0.6, 0, N)
  foot.addColorStop(0, 'rgba(60,44,24,0)')
  foot.addColorStop(1, 'rgba(60,44,24,0.45)')
  col.g.fillStyle = foot
  col.g.fillRect(0, 0, N, N)
  for (let i = 0; i < 40; i++) {
    const x = rand() * N
    const y = rand() * N
    const r = 20 + rand() * 70
    const gr = col.g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, rand() < 0.5 ? 'rgba(80,58,30,0.2)' : 'rgba(255,245,220,0.12)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    col.g.fillStyle = gr
    col.g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  col.g.strokeStyle = 'rgba(50,36,18,0.55)' // a darker edge: the bolt rope
  col.g.lineWidth = 8
  col.g.strokeRect(0, 0, N, N)
  return pair(col.c, bmp.c)
}

/** The black flag with a skull and crossed bones. */
export function flagTexture(): THREE.CanvasTexture {
  const w = 256
  const h = 160
  const { c, g } = make(w, h)
  g.fillStyle = '#0c0c0e'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`
    g.fillRect(Math.random() * w, Math.random() * h, 1, 1)
  }
  g.fillStyle = '#ece6d6'
  g.strokeStyle = '#ece6d6'
  g.lineCap = 'round'
  g.lineWidth = 10
  // the crossed bones behind the skull
  for (const s of [-1, 1]) {
    g.beginPath()
    g.moveTo(w / 2 - s * 62, h * 0.8)
    g.lineTo(w / 2 + s * 62, h * 0.2)
    g.stroke()
    for (const e of [0.2, 0.8]) {
      for (const d of [-5, 5]) {
        g.beginPath()
        g.arc(w / 2 + s * 62 * (e === 0.2 ? 1 : -1) + d * 0.6, h * (e === 0.2 ? 0.2 : 0.8) + d, 6, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
  // the skull: cranium, jaw, eyes, nose, teeth
  g.fillStyle = '#ece6d6'
  g.beginPath()
  g.ellipse(w / 2, h * 0.44, 31, 30, 0, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.roundRect(w / 2 - 19, h * 0.6, 38, 22, 5)
  g.fill()
  g.fillStyle = '#0c0c0e'
  for (const s of [-1, 1]) {
    g.beginPath()
    g.ellipse(w / 2 + s * 13, h * 0.44, 8.5, 9.5, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.beginPath()
  g.moveTo(w / 2, h * 0.52)
  g.lineTo(w / 2 - 4.5, h * 0.6)
  g.lineTo(w / 2 + 4.5, h * 0.6)
  g.fill()
  g.lineWidth = 1.6
  g.strokeStyle = '#0c0c0e'
  for (let i = -2; i <= 2; i++) {
    g.beginPath()
    g.moveTo(w / 2 + i * 7, h * 0.65)
    g.lineTo(w / 2 + i * 7, h * 0.72)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Dark polished walnut: long irregular grain, darker streaks, a little figure. */
export function walnutTexture(): Maps {
  const N = 512
  const col = make(N)
  const bmp = make(N)
  const rand = seeded(907)
  const g0 = col.g.createLinearGradient(0, 0, 0, N)
  g0.addColorStop(0, '#3b2517')
  g0.addColorStop(0.5, '#4a2f1d')
  g0.addColorStop(1, '#35210f')
  col.g.fillStyle = g0
  col.g.fillRect(0, 0, N, N)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  for (let i = 0; i < 220; i++) {
    const y = rand() * N
    const dark = rand() < 0.62
    col.g.strokeStyle = dark ? `rgba(14,7,2,${0.1 + rand() * 0.28})` : `rgba(150,100,60,${0.05 + rand() * 0.1})`
    col.g.lineWidth = 0.6 + rand() * 3.2
    col.g.beginPath()
    col.g.moveTo(0, y)
    col.g.bezierCurveTo(N * 0.3, y + (rand() - 0.5) * 22, N * 0.65, y + (rand() - 0.5) * 22, N, y + (rand() - 0.5) * 10)
    col.g.stroke()
    bmp.g.strokeStyle = `rgba(${rand() < 0.5 ? 50 : 215},${rand() < 0.5 ? 50 : 215},${rand() < 0.5 ? 50 : 215},0.18)`
    bmp.g.lineWidth = 0.7
    bmp.g.beginPath()
    bmp.g.moveTo(0, y)
    bmp.g.lineTo(N, y + (rand() - 0.5) * 8)
    bmp.g.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const x = rand() * N
    const y = rand() * N
    for (let k = 4; k > 0; k--) {
      col.g.strokeStyle = `rgba(16,8,3,${0.1 * (5 - k)})`
      col.g.lineWidth = 1.5
      col.g.beginPath()
      col.g.ellipse(x, y, 30 * k, 7 * k, 0, 0, Math.PI * 2)
      col.g.stroke()
    }
  }
  return pair(col.c, bmp.c)
}

/** Brushed brass: fine lines along the length in the bump, a warm gradient and a few scuffs in the colour. */
export function brassTexture(): Maps {
  const N = 256
  const col = make(N)
  const bmp = make(N)
  const rand = seeded(311)
  const g0 = col.g.createLinearGradient(0, 0, N, 0)
  g0.addColorStop(0, '#b08a3e')
  g0.addColorStop(0.5, '#c9a352')
  g0.addColorStop(1, '#a37f35')
  col.g.fillStyle = g0
  col.g.fillRect(0, 0, N, N)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  for (let i = 0; i < 420; i++) {
    const y = rand() * N
    bmp.g.strokeStyle = `rgba(${rand() < 0.5 ? 40 : 220},${rand() < 0.5 ? 40 : 220},${rand() < 0.5 ? 40 : 220},0.3)`
    bmp.g.lineWidth = 0.5 + rand() * 0.8
    bmp.g.beginPath()
    bmp.g.moveTo(0, y)
    bmp.g.lineTo(N, y + (rand() - 0.5) * 2)
    bmp.g.stroke()
    col.g.strokeStyle = rand() < 0.5 ? 'rgba(255,235,170,0.06)' : 'rgba(70,45,10,0.07)'
    col.g.lineWidth = 0.7
    col.g.beginPath()
    col.g.moveTo(0, y)
    col.g.lineTo(N, y)
    col.g.stroke()
  }
  return pair(col.c, bmp.c)
}

/** Rope: twisted strands. Runs along v of a tube. */
export function ropeTexture(): Maps {
  const N = 128
  const col = make(N)
  const bmp = make(N)
  col.g.fillStyle = '#4a3720'
  col.g.fillRect(0, 0, N, N)
  bmp.g.fillStyle = '#808080'
  bmp.g.fillRect(0, 0, N, N)
  for (let i = -N; i < N * 2; i += 12) {
    for (const [g, c] of [[col.g, 'rgba(18,10,4,0.5)'], [bmp.g, 'rgba(30,30,30,0.8)']] as const) {
      g.strokeStyle = c
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i + N * 0.45, N)
      g.stroke()
    }
    col.g.strokeStyle = 'rgba(190,150,95,0.35)'
    col.g.lineWidth = 2
    col.g.beginPath()
    col.g.moveTo(i + 6, 0)
    col.g.lineTo(i + 6 + N * 0.45, N)
    col.g.stroke()
  }
  return pair(col.c, bmp.c)
}

/** The nameplate's engraving: two lines of serif capitals, dark and cut in (the bump), with a lighter lip below each cut. */
export function plaqueTexture(): Maps {
  const w = 1024
  const h = 192
  const col = make(w, h)
  const bmp = make(w, h)
  col.c.width = bmp.c.width = w * 2 // drawn at twice the size so the lettering stays sharp up close
  col.c.height = bmp.c.height = h * 2
  col.g.scale(2, 2)
  bmp.g.scale(2, 2)
  col.g.fillStyle = '#b8923f'
  col.g.fillRect(0, 0, w, h)
  const g0 = col.g.createLinearGradient(0, 0, w, 0)
  g0.addColorStop(0, 'rgba(255,230,160,0.0)')
  g0.addColorStop(0.5, 'rgba(255,230,160,0.14)')
  g0.addColorStop(1, 'rgba(255,230,160,0)')
  col.g.fillStyle = g0
  col.g.fillRect(0, 0, w, h)
  bmp.g.fillStyle = '#9a9a9a'
  bmp.g.fillRect(0, 0, w, h)
  const rand = seeded(5)
  for (let i = 0; i < 160; i++) {
    bmp.g.strokeStyle = `rgba(${rand() < 0.5 ? 70 : 220},${rand() < 0.5 ? 70 : 220},${rand() < 0.5 ? 70 : 220},0.25)`
    bmp.g.lineWidth = 0.6
    const y = rand() * h
    bmp.g.beginPath()
    bmp.g.moveTo(0, y)
    bmp.g.lineTo(w, y)
    bmp.g.stroke()
  }
  // a thin engraved border
  col.g.strokeStyle = 'rgba(60,38,8,0.75)'
  col.g.lineWidth = 3
  col.g.strokeRect(10, 10, w - 20, h - 20)
  bmp.g.strokeStyle = '#2a2a2a'
  bmp.g.lineWidth = 3
  bmp.g.strokeRect(10, 10, w - 20, h - 20)
  for (const [text, size, y, spacing] of [['BLACK PEARL', 94, 78, 16], ['VOYAGE BEYOND THE EDGE', 38, 148, 6]] as const) {
    for (const ctx of [col.g, bmp.g]) {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `700 ${size}px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`
      ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`
    }
    bmp.g.fillStyle = '#e6e6e6' // the lip, a hair lower and lighter
    bmp.g.fillText(text, w / 2 + 1.5, y + 2.5)
    col.g.fillStyle = 'rgba(255,236,180,0.45)'
    col.g.fillText(text, w / 2 + 1.2, y + 2.2)
    col.g.fillStyle = '#140a02' // the cut itself
    col.g.fillText(text, w / 2, y)
    bmp.g.fillStyle = '#1a1a1a'
    bmp.g.fillText(text, w / 2, y)
  }
  const m = pair(col.c, bmp.c)
  m.map.anisotropy = m.bump.anisotropy = 16
  return m
}
