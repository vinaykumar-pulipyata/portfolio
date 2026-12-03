import { useEffect, useRef } from 'react'

const GLYPHS = 'ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789'
const MAX_MS = 60_000 // stops by itself so a forgotten animation never runs forever
const COL = 16 // column width in CSS px

/** Falling-character animation that fills its parent. Click, Esc or any key (handled by the parent) ends it. */
export default function MatrixRain({ onExit }: { onExit: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return

    const dpr = window.devicePixelRatio || 1
    const w = el.clientWidth
    const h = el.clientHeight
    el.width = w * dpr
    el.height = h * dpr
    ctx.scale(dpr, dpr)

    // use the terminal's current theme colour
    const color = getComputedStyle(el).getPropertyValue('--term-fg').trim() || '#7dff9a'
    const bg = getComputedStyle(el).getPropertyValue('--term-bg').trim() || '#000'
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    const columns = Math.ceil(w / COL)
    const drops = Array.from({ length: columns }, () => Math.floor((-Math.random() * h) / COL))

    const tick = () => {
      ctx.globalAlpha = 0.14 // fade the previous frame to leave trails
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
      ctx.fillStyle = color
      ctx.font = `${COL - 2}px ui-monospace, Menlo, monospace`
      for (let i = 0; i < columns; i++) {
        const y = drops[i] * COL
        if (y > 0) ctx.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], i * COL, y)
        if (y > h && Math.random() > 0.975) drops[i] = 0
        drops[i]++
      }
    }

    const timer = setInterval(tick, 55)
    const stop = setTimeout(onExit, MAX_MS)
    return () => {
      clearInterval(timer)
      clearTimeout(stop)
    }
  }, [onExit])

  return (
    <div className="matrix" onClick={onExit} role="img" aria-label="Digital rain animation. Press any key to stop.">
      <canvas ref={canvas} />
      <span className="matrix__hint">press any key to exit</span>
    </div>
  )
}
