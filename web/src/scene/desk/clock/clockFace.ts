// Pure canvas drawing, no React, so it can be tested on its own.
//
// The clock face is an airport-terminal split-flap board: every character sits on a hinged card,
// split across the middle, and flips down to the next character when it changes.

export const CANVAS_W = 800
export const CANVAS_H = 256

const FLIP_MS = 260 // how long one flip takes
const YELLOW = '#f4f1ea' // main characters: crisp off-white on the dark cards
const WHITE = '#ece8df' // date characters
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif'

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

interface Cell {
  x: number
  y: number
  w: number
  h: number
  /** Font size of the character. */
  size: number
  color: string
  /** The character shown now, the one before it, and when the flip between them started (ms). */
  cur: string
  prev: string
  t0: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Rounded rectangle path (arcTo, so it works in every canvas implementation). */
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * One half of a flap card, with the character cut in half by the hinge. `scale` squashes the half
 * about the hinge: 1 is lying flat, 0 is standing on edge (the moment it passes the vertical).
 */
function paintHalf(ctx: CanvasRenderingContext2D, c: Cell, ch: string, half: 'top' | 'bottom', scale: number, shade: number) {
  if (scale <= 0.001) return
  const mid = c.y + c.h / 2
  const r = Math.min(9, c.w * 0.13)
  ctx.save()
  ctx.translate(0, mid)
  ctx.scale(1, scale)
  ctx.translate(0, -mid)
  // clip to this half of the rounded card
  roundedRect(ctx, c.x, c.y, c.w, c.h, r)
  ctx.clip()
  ctx.beginPath()
  ctx.rect(c.x, half === 'top' ? c.y : mid, c.w, c.h / 2)
  ctx.clip()
  // the card: top halves are a little lighter, as they catch the light
  const g = ctx.createLinearGradient(0, half === 'top' ? c.y : mid, 0, half === 'top' ? mid : c.y + c.h)
  if (half === 'top') {
    g.addColorStop(0, '#2a2a2a')
    g.addColorStop(1, '#1b1b1b')
  } else {
    g.addColorStop(0, '#171717')
    g.addColorStop(1, '#0e0e0e')
  }
  ctx.fillStyle = g
  ctx.fillRect(c.x, c.y, c.w, c.h)
  // the character, centred on the whole card and cut by the clip
  ctx.fillStyle = c.color
  ctx.font = `700 ${c.size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(ch, c.x + c.w / 2, mid + c.size * 0.04)
  if (shade > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${shade})`
    ctx.fillRect(c.x, c.y, c.w, c.h)
  }
  ctx.restore()
}

function paintCell(ctx: CanvasRenderingContext2D, c: Cell, ms: number) {
  const mid = c.y + c.h / 2
  const p = clamp01((ms - c.t0) / FLIP_MS)
  if (p >= 1 || c.prev === c.cur) {
    paintHalf(ctx, c, c.cur, 'top', 1, 0)
    paintHalf(ctx, c, c.cur, 'bottom', 1, 0)
  } else {
    // behind the flap: the new top half is revealed, the old bottom half is still showing
    paintHalf(ctx, c, c.cur, 'top', 1, 0)
    paintHalf(ctx, c, c.prev, 'bottom', 1, 0)
    if (p < 0.5) {
      // the old top half falls toward the hinge
      const s = Math.cos(p * Math.PI)
      paintHalf(ctx, c, c.prev, 'top', s, 0.55 * (1 - s))
    } else {
      // the new bottom half swings down onto the old one
      const s = Math.sin((p - 0.5) * Math.PI)
      paintHalf(ctx, c, c.cur, 'bottom', s, 0.4 * (1 - s))
    }
  }
  // the hinge: a dark seam with a faint highlight under it, and a notch at each end
  ctx.fillStyle = '#000'
  ctx.fillRect(c.x, mid - 1.5, c.w, 3)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'
  ctx.fillRect(c.x, mid + 1.5, c.w, 1)
  ctx.fillStyle = '#000'
  ctx.fillRect(c.x, mid - 4, 4, 8)
  ctx.fillRect(c.x + c.w - 4, mid - 4, 4, 8)
}

/** The characters the board should show right now, in cell order (see `layout`). */
function targets(date: Date): string[] {
  const h24 = date.getHours()
  const hh = String(h24 % 12 || 12).padStart(2, ' ')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  const dateText = `${WEEKDAYS[date.getDay()]} ${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
  return [hh[0], hh[1], mm[0], mm[1], ss[0], ss[1], h24 >= 12 ? 'P' : 'A', 'M', ...dateText]
}

function layout(): { cells: Cell[]; colons: { x: number; y: number; h: number }[] } {
  const cells: Cell[] = []
  const colons: { x: number; y: number; h: number }[] = []
  const blank = (x: number, y: number, w: number, h: number, size: number, color: string): Cell => ({ x, y, w, h, size, color, cur: ' ', prev: ' ', t0: -1e9 })

  // main row: HH : MM : SS  [A|P][M], centred
  const y = 52
  const h = 112
  const big = 84
  const small = 64
  const total = 6 * big + 3 * 5 + 2 * 26 + 20 + 2 * small + 5
  let x = (CANVAS_W - total) / 2
  for (let group = 0; group < 3; group++) {
    cells.push(blank(x, y, big, h, 100, YELLOW))
    x += big + 5
    cells.push(blank(x, y, big, h, 100, YELLOW))
    x += big
    if (group < 2) {
      colons.push({ x: x + 13, y, h })
      x += 26
    }
  }
  x += 20
  cells.push(blank(x, y, small, h, 58, YELLOW))
  x += small + 5
  cells.push(blank(x, y, small, h, 58, YELLOW))

  // footer row: the date, one small card per character (15 characters, spaces are blank cards)
  const dw = 48
  const dh = 72
  const dTotal = 15 * dw + 14 * 4
  let dx = (CANVAS_W - dTotal) / 2
  for (let i = 0; i < 15; i++) {
    cells.push(blank(dx, 172, dw, dh, 54, WHITE))
    dx += dw + 4
  }
  return { cells, colons }
}

/**
 * The airport board. `tick` is called every frame; it repaints only when a character changed or
 * a flip is still in progress, and returns whether it painted (so the caller can re-upload the texture).
 */
export class FlapBoard {
  private cells: Cell[]
  private colons: { x: number; y: number; h: number }[]
  private dirty = true

  constructor() {
    const l = layout()
    this.cells = l.cells
    this.colons = l.colons
  }

  tick(ctx: CanvasRenderingContext2D, date: Date, ms: number, animate: boolean): boolean {
    targets(date).forEach((ch, i) => {
      const c = this.cells[i]
      if (c.cur === ch) return
      c.prev = c.cur
      c.cur = ch
      c.t0 = animate ? ms : -1e9 // no flip when motion is reduced
      this.dirty = true
    })
    const flipping = this.cells.some((c) => ms - c.t0 < FLIP_MS)
    if (!this.dirty && !flipping) return false
    this.paint(ctx, ms)
    this.dirty = flipping // one more paint is needed after the last flip lands
    return true
  }

  private paint(ctx: CanvasRenderingContext2D, ms: number) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)
    ctx.fillStyle = '#f7f6f2'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

    // header, like the top of a departures board
    ctx.fillStyle = '#1a1a1a'
    ctx.font = `700 22px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('L O C A L   T I M E', this.cells[0].x + 2, 28)
    ctx.fillRect(this.cells[0].x, 40, 12, 3)

    for (const c of this.cells) paintCell(ctx, c, ms)

    // the colons between hours, minutes and seconds
    ctx.fillStyle = '#1a1a1a'
    for (const k of this.colons) {
      for (const f of [0.34, 0.66]) {
        ctx.beginPath()
        ctx.arc(k.x, k.y + k.h * f, 6, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
