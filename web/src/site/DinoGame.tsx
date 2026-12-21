import { useEffect, useRef } from 'react'

const H = 79
const GROUND = 69 // the line the dinosaur runs on is also the line above the foot's row, so it sits near the bottom of the canvas (only the little bumps are under it)
const G = 0.4
const JUMP = -4.4
const NUMBER_SIZE = 13 // every number is the same size
const PX = 1.5 // one pixel of the dinosaur, in CSS pixels
const DX = 24 // where the dinosaur stands

// The dinosaur, as the offline page of Chrome has it: a T-rex facing right, drawn from a grid of pixels (X) with a hole for the eye.
const BODY = [
  '.........XXXXXXX.',
  '........XXXXXXXXX',
  '........XX.XXXXXX',
  '........XXXXXXXXX',
  '........XXXXXXXXX',
  '........XXXXX....',
  '........XXXXXXX..',
  'X......XXXXX.....',
  'X.....XXXXXXX..X.',
  'XX...XXXXXXXXXXX.',
  'XXX.XXXXXXXXXXX..',
  '.XXXXXXXXXXXXXX..',
  '..XXXXXXXXXXXX...',
  '...XXXXXXXXXX....',
  '....XXXXXXXX.....',
]
// the legs, three rows: [left, right]; one is lifted as the other strikes
const LEG_DOWN = ['XXX', '.XX', '.XX']
const LEG_UP = ['XXX', '...', '...']
const W_COLS = BODY[0].length
const DINO_W = W_COLS * PX
const DINO_H = (BODY.length + 3) * PX

// the brackets the numbers wear, one kind after another
const BRACKETS = [
  ['(', ')'],
  ['[', ']'],
  ['{', '}'],
  ['<', '>'],
] as const

type Phase = 'idle' | 'play' | 'over'
interface Obstacle {
  x: number
  text: string
  size: number
  w: number
  h: number
}

/**
 * The page's last word is a game: Chrome's offline dinosaur, with numbers in brackets for the obstacles, in sequence. It runs along a line of bumps under drifting clouds and jumps
 * the numbers that come at it, counting up in order (1, 2, 3 ...). The numbers are the score: no other score is shown. Nothing runs until you start it (a tap or click on it, or Space or
 * the up arrow when it has focus), and the loop pauses whenever it is off screen.
 */
/** `onLabel` is told what the game has to say (how to play, then what to do next); the page shows it, in the foot, beside the line. */
export default function DinoGame({ onLabel }: { onLabel: (text: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const phase = useRef<Phase>('idle')
  const press = useRef<() => void>(() => {})

  useEffect(() => {
    const canvas = cv.current
    const host = wrap.current
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let W = 0
    let dpr = 1
    let y = 0 // height above the ground
    let vy = 0
    let t = 0
    let speed = 5
    let score = 0 // only speeds the game up as it goes on; it is not shown (the numbers jumped are the score)
    let obs: Obstacle[] = []
    let next = 1 // the number on the next obstacle: they count up, 1, 2, 3 ...
    let bumps: number[] = []
    let clouds: { x: number; y: number; s: number }[] = []
    let raf = 0
    let visible = false

    const font = (size: number) => `700 ${size}px ui-monospace, 'SF Mono', Menlo, Consolas, monospace`

    const makeScenery = () => {
      bumps = Array.from({ length: Math.ceil(W / 24) + 2 }, () => (Math.random() < 0.28 ? 1 + Math.floor(Math.random() * 2) : 0))
      clouds = Array.from({ length: 3 }, (_, i) => ({ x: (W / 3) * i + Math.random() * 120, y: 5 + Math.random() * 8, s: 0.8 + Math.random() * 0.5 }))
    }

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const c = getComputedStyle(host).color
      ctx.fillStyle = c
      ctx.strokeStyle = c

      // clouds: a flat pill with a small hump, faint
      ctx.globalAlpha = 0.28
      for (const k of clouds) {
        const w = 46 * k.s
        ctx.fillRect(k.x, k.y, w, 5 * k.s)
        ctx.fillRect(k.x + w * 0.2, k.y - 5 * k.s, w * 0.4, 5 * k.s)
      }

      // the ground: a line, with small bumps and dashes in it that run past
      ctx.globalAlpha = 0.6
      ctx.fillRect(0, GROUND, W, 1)
      const off = (t * speed) % 24
      for (let i = 0; i < bumps.length; i++) {
        const x = i * 24 - off
        if (bumps[i]) ctx.fillRect(x, GROUND + 4 + bumps[i] * 2, 3 + bumps[i] * 3, 1)
      }
      ctx.globalAlpha = 1

      // the numbers
      for (const o of obs) {
        ctx.font = font(o.size)
        ctx.textBaseline = 'alphabetic'
        ctx.textAlign = 'left'
        ctx.fillText(o.text, o.x, GROUND)
      }

      // the dinosaur: the body, then the legs (both down in the air, and alternating on the ground; still when the game is not running)
      const top = GROUND - DINO_H - y
      const pix = (rows: string[], ox: number, oy: number) => {
        for (let r = 0; r < rows.length; r++) for (let q = 0; q < rows[r].length; q++) if (rows[r][q] === 'X') ctx.fillRect(DX + (ox + q) * PX, top + (oy + r) * PX, PX, PX)
      }
      pix(BODY, 0, 0)
      const air = y > 0
      const stride = phase.current === 'play' && !air ? Math.floor(t / 5) % 2 : 0
      pix(air || phase.current !== 'play' ? LEG_DOWN : stride ? LEG_DOWN : LEG_UP, 5, BODY.length)
      pix(air || phase.current !== 'play' ? LEG_DOWN : stride ? LEG_UP : LEG_DOWN, 9, BODY.length)

      if (phase.current === 'over') {
        ctx.globalAlpha = 1
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.font = font(12)
        ctx.fillText('G A M E   O V E R', W / 2, 18)
      }
      ctx.globalAlpha = 1
    }

    const fit = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = host.clientWidth
      canvas.width = W * dpr
      canvas.height = H * dpr
      canvas.style.height = `${H}px`
      makeScenery()
      draw()
    }

    const reset = () => {
      y = 0
      vy = 0
      t = 0
      speed = 5
      score = 0
      obs = []
      next = 1
    }

    const spawn = () => {
      // the numbers come in turn in different brackets: (1) [2] {3} <4> (5) ...
      const [open, close] = BRACKETS[(next - 1) % BRACKETS.length]
      const text = `${open}${next++}${close}`
      const size = NUMBER_SIZE
      ctx.font = font(size)
      obs.push({ x: W + 10, text, size, w: ctx.measureText(text).width, h: size * 0.72 })
    }

    const step = () => {
      raf = 0
      if (phase.current !== 'play' || !visible) return
      t++
      vy += G
      y = Math.max(0, y - vy)
      if (y === 0) vy = 0
      speed = Math.min(12, 5 + score / 200)
      score += speed * 0.1
      for (const o of obs) o.x -= speed
      obs = obs.filter((o) => o.x + o.w > -10)
      for (const k of clouds) {
        k.x -= speed * 0.15
        if (k.x < -80) k.x = W + Math.random() * 100
      }
      const last = obs[obs.length - 1]
      if (!last || W - last.x > 300 + speed * 18 + Math.random() * 260) spawn()
      // the dinosaur's box is a little smaller than its picture, so a graze is forgiven
      for (const o of obs) {
        if (o.x < DX + DINO_W - 6 && o.x + o.w > DX + 6 && y < o.h - 4) {
          phase.current = 'over'
          onLabel('Again?')
        }
      }
      draw()
      raf = requestAnimationFrame(step)
    }

    const jump = () => {
      if (phase.current !== 'play') {
        reset()
        phase.current = 'play'
        onLabel('Jump over the numbers')
        if (!raf) raf = requestAnimationFrame(step)
      }
      if (y === 0) vy = JUMP
    }
    press.current = jump

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && phase.current === 'play' && !raf) raf = requestAnimationFrame(step)
    })
    io.observe(host)
    const ro = new ResizeObserver(fit)
    ro.observe(host)
    fit()
    // The game is drawn in the colour of the page's text, which it reads when it draws: a game that is not running draws nothing, so when the theme changes it
    // is drawn again (for a moment, a frame at a time, in case the colour is still on its way).
    const site = host.closest<HTMLElement>('.site')
    let follow = 0
    const recolour = () => {
      cancelAnimationFrame(follow)
      const t0 = performance.now()
      const tick = () => {
        draw()
        if (performance.now() - t0 < 1000) follow = requestAnimationFrame(tick)
      }
      follow = requestAnimationFrame(tick)
    }
    const theme = new MutationObserver(recolour)
    if (site) theme.observe(site, { attributes: true, attributeFilter: ['data-mode'] })
    return () => {
      io.disconnect()
      ro.disconnect()
      theme.disconnect()
      cancelAnimationFrame(follow)
      cancelAnimationFrame(raf)
    }
    // onLabel is a state setter: stable for the life of the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="dino" ref={wrap}>
      <canvas
        ref={cv}
        tabIndex={0}
        role="img"
        aria-label="A small running game, like the offline dinosaur: press Space or tap to start and to jump over the numbers"
        onPointerDown={() => press.current()}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'ArrowUp') {
            e.preventDefault()
            press.current()
          }
        }}
      />
    </div>
  )
}