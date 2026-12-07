// The watch's printed faces, painted on canvases: the bezel insert, the translucent teal dial, the calendar discs under it and the day/date window.
// Everything is drawn from the photographs of the SRPJ45K1 (not from manufacturer artwork), so lettering and proportions are approximate.
import * as THREE from 'three'
import { canvas } from '../scene/shared/canvas'

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const font = (px: number, weight = 600, family = 'system-ui, -apple-system, Helvetica, Arial, sans-serif') => `${weight} ${px}px ${family}`

/** The bezel insert: black, with a teal sector from 0 to about 21 minutes, white numerals every 10, a pip at 0 and minute marks. 12 o'clock is up. */
export function bezelTexture(): THREE.CanvasTexture {
  const S = 1024
  const c = canvas(S, S)
  const g = c.getContext('2d')!
  const cx = S / 2
  const R = S / 2
  g.fillStyle = '#0b0c0e'
  g.fillRect(0, 0, S, S)
  const ang = (min: number) => (min / 60) * Math.PI * 2 - Math.PI / 2
  // the teal sector
  g.fillStyle = '#12808f'
  g.beginPath()
  g.moveTo(cx, cx)
  g.arc(cx, cx, R, ang(0), ang(21))
  g.closePath()
  g.fill()
  // clear the middle (the insert is a ring; this keeps the unused part from showing in the texture)
  g.save()
  g.fillStyle = '#0b0c0e'
  g.beginPath()
  g.arc(cx, cx, R * 0.86, 0, Math.PI * 2)
  g.fill()
  g.restore()
  // minute marks and numerals
  g.fillStyle = '#eef1f2'
  g.strokeStyle = '#eef1f2'
  for (let m = 0; m < 60; m++) {
    const a = ang(m)
    const inner = m % 5 === 0 ? 0.9 : 0.935
    g.lineWidth = m % 10 === 0 ? 7 : m % 5 === 0 ? 5 : 3
    if (m % 10 === 0 && m !== 0) continue // numerals take these
    if (m === 0) continue
    if (m < 21 && m % 5 !== 0) {
      g.beginPath()
      g.arc(cx + Math.cos(a) * R * 0.925, cx + Math.sin(a) * R * 0.925, 5, 0, Math.PI * 2)
      g.fill()
      continue
    }
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * R * inner, cx + Math.sin(a) * R * inner)
    g.lineTo(cx + Math.cos(a) * R * 0.975, cx + Math.sin(a) * R * 0.975)
    g.stroke()
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = font(74, 700)
  for (const m of [10, 20, 30, 40, 50]) {
    const a = ang(m)
    g.save()
    g.translate(cx + Math.cos(a) * R * 0.915, cx + Math.sin(a) * R * 0.915)
    g.rotate(a + Math.PI / 2)
    g.fillText(String(m), 0, 0)
    g.restore()
  }
  // the pip at zero: a silver triangle
  g.save()
  g.translate(cx, cx - R * 0.925)
  g.fillStyle = '#d9dde0'
  g.beginPath()
  g.moveTo(-34, -18)
  g.lineTo(34, -18)
  g.lineTo(0, 36)
  g.closePath()
  g.fill()
  g.restore()
  return tex(c)
}

/** The dial: translucent teal, a darker chapter ring with the minute track's printing, "SEIKO", the Seiko 5 mark and "Automatic". */
export function dialTexture(): THREE.CanvasTexture {
  const S = 1024
  const c = canvas(S, S)
  const g = c.getContext('2d')!
  const cx = S / 2
  const grad = g.createRadialGradient(cx, cx, 0, cx, cx, cx)
  grad.addColorStop(0, '#1f9bb4')
  grad.addColorStop(0.7, '#12829c')
  grad.addColorStop(1, '#0a5f78')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  // the dark chapter ring the minute track is printed on
  g.fillStyle = 'rgba(8,24,34,0.88)'
  g.beginPath()
  g.arc(cx, cx, cx * 0.99, 0, Math.PI * 2)
  g.arc(cx, cx, cx * 0.86, 0, Math.PI * 2, true)
  g.fill()
  // concentric rings, as printed
  g.strokeStyle = 'rgba(255,255,255,0.12)'
  g.lineWidth = 2
  for (const r of [0.3, 0.52, 0.7]) {
    g.beginPath()
    g.arc(cx, cx, cx * r, 0, Math.PI * 2)
    g.stroke()
  }
  g.fillStyle = '#f4fbfc'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = font(54, 700, 'Georgia, "Times New Roman", serif')
  g.fillText('SEIKO', cx, cx * 0.56)
  g.font = font(80, 800, 'system-ui, Helvetica, Arial, sans-serif')
  g.fillText('5', cx, cx * 0.68)
  g.font = 'italic 600 46px "Brush Script MT", "Snell Roundhand", cursive'
  g.fillText('Automatic', cx, cx * 1.38)
  return tex(c)
}

/** A calendar disc: numbers or names set round a ring, turned so the right one sits at 3 o'clock behind the window. */
export function ringTexture(items: string[], color: string, rotate: boolean, fontPx: number): THREE.CanvasTexture {
  const S = 1024
  const c = canvas(S, S)
  const g = c.getContext('2d')!
  const cx = S / 2
  g.fillStyle = 'rgba(0,0,0,0)'
  g.clearRect(0, 0, S, S)
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = font(fontPx, 700)
  const n = items.length
  items.forEach((s, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    g.save()
    g.translate(cx + Math.cos(a) * cx * 0.76, cx + Math.sin(a) * cx * 0.76)
    if (rotate) g.rotate(a + Math.PI / 2)
    g.fillText(s, 0, 0)
    g.restore()
  })
  return tex(c)
}

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

/** The day-date window at 3 o'clock: white, with the weekday (red on Sunday) and the date, repainted as the day changes. */
export function makeWindow() {
  const c = canvas(512, 256)
  const t = tex(c)
  const paint = (date: Date) => {
    const g = c.getContext('2d')!
    g.fillStyle = '#f6f6f2'
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#c8c8c0'
    g.fillRect(300, 0, 6, 256)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = font(112, 800)
    const d = date.getDay()
    g.fillStyle = d === 0 ? '#d4202a' : d === 6 ? '#1c4fb0' : '#15151a'
    g.fillText(DAYS[d], 150, 132)
    g.fillStyle = '#15151a'
    g.fillText(String(date.getDate()), 410, 132)
    t.needsUpdate = true
  }
  return { texture: t, paint }
}
