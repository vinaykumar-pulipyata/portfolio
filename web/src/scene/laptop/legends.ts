import * as THREE from 'three'
import { canvas } from '../shared/canvas'
import { KB, KEY_H, type Key } from './keyboard'
import { MM } from '../shared/units'

// The letters, numbers and symbols printed on the keycaps. One flat quad lies on each key, with an atlas of all the
// legends as its texture, so the whole keyboard is a single mesh and a single texture.

/** What is printed on each key, in the same order as `keyboardLayout()`: six rows, then the four arrows. */
export const KEY_LABELS: string[] = [
  'esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'ins', 'del',
  '`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'delete',
  'tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\',
  'caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return',
  'shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift',
  'fn', 'ctrl', 'alt', 'cmd', '', 'cmd',
  '◀', '▲', '▼', '▶',
]

const COLS = 10
const CELL = 128
const SMALL = new Set(['esc', 'tab', 'caps', 'shift', 'return', 'delete', 'ctrl', 'alt', 'cmd', 'fn', 'ins', 'del']) // word keys: smaller type
const FN_ROW = /^F\d+$/

/** The atlas: every distinct legend once, white on transparent, in a grid. Returns the texture and each label's cell. */
export function legendAtlas() {
  const labels = [...new Set(KEY_LABELS.filter(Boolean))]
  const rows = Math.ceil(labels.length / COLS)
  const c = canvas(COLS * CELL, rows * CELL)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  labels.forEach((l, i) => {
    const cx = (i % COLS) * CELL + CELL / 2
    const cy = Math.floor(i / COLS) * CELL + CELL / 2
    const size = SMALL.has(l) ? 38 : FN_ROW.test(l) ? 40 : l.length === 1 && /[◀▲▼▶]/.test(l) ? 54 : 78
    ctx.font = `600 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`
    let s = size
    while (ctx.measureText(l).width > CELL - 14 && s > 14) {
      s -= 2
      ctx.font = `600 ${s}px "Helvetica Neue", Helvetica, Arial, sans-serif`
    }
    ctx.fillText(l, cx, cy + 3)
  })
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { texture, cell: new Map(labels.map((l, i) => [l, i])), rows }
}

/** One flat quad per labelled key, lying on the key's top, textured from the atlas. */
export function legendGeometry(keys: Key[], cell: Map<string, number>, rows: number): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const y = KB.floorY + KEY_H + 0.05 * MM
  keys.forEach((k, i) => {
    const label = KEY_LABELS[i]
    if (!label) return
    const n = cell.get(label) ?? 0
    const col = n % COLS
    const row = Math.floor(n / COLS)
    // the legend is a square, sized to the narrower side of the key; a word key's type is already scaled to its cell
    const h = (Math.min(k.w, k.d) * 0.9) / 2
    const u0 = col / COLS
    const u1 = (col + 1) / COLS
    const v1 = 1 - row / rows // the cell's top edge in the texture
    const v0 = 1 - (row + 1) / rows
    const base = pos.length / 3
    // back-left, back-right, front-right, front-left: the top of the letters points to the back of the keyboard
    pos.push(k.x - h, y, k.z - h, k.x + h, y, k.z - h, k.x + h, y, k.z + h, k.x - h, y, k.z + h)
    uv.push(u0, v1, u1, v1, u1, v0, u0, v0)
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
