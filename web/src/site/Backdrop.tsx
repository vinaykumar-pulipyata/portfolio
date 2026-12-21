import { useEffect, useRef, type RefObject } from 'react'

/** One clock for every backdrop on the page: the sky under the hello, the title and the site is drawn by separate canvases, and they must show the same clouds at the same moment so the hand-offs between them are not seen. */
const CLOCK = performance.now()
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'

/**
 * A full-size canvas that draws one fragment shader, slowly, behind the page (the sky). It is drawn at half size and scaled up (it is soft anyway), and
 * only runs while `on`; with reduced motion it is a single still frame. Two numbers are given to the shader: `level` (`a`: 0 for the day sky, 1 for the
 * night sky: where the sky is going) and `sweep` (`n`, read every frame from a ref: 0 when a change has not begun, 1 when it has reached the whole sky).
 * The sky uses them to turn from day to night, or back, while something else (the symbiote) is taking over the page.
 */
export default function Backdrop({ frag, on, className, level = 0, sweep }: { frag: string; on: boolean; className: string; level?: number; sweep?: RefObject<number> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef(on)
  const target = useRef(level)
  const kick = useRef<() => void>(() => {})
  useEffect(() => {
    live.current = on
    kick.current()
  }, [on])
  useEffect(() => {
    target.current = level
    kick.current()
  }, [level])

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' })
    if (!gl) return
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag))
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      console.warn('backdrop shader:', gl.getProgramInfoLog(pr))
      return
    }
    gl.useProgram(pr)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const ur = gl.getUniformLocation(pr, 'r')
    const ut = gl.getUniformLocation(pr, 't')
    const un = gl.getUniformLocation(pr, 'n')
    const ua = gl.getUniformLocation(pr, 'a')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let clock = 0
    let last = 0
    const fit = () => {
      const w = Math.max(2, Math.round(cv.clientWidth / 2))
      const h = Math.max(2, Math.round(cv.clientHeight / 2))
      if (cv.width !== w || cv.height !== h) {
        cv.width = w
        cv.height = h
        gl.viewport(0, 0, w, h)
      }
    }
    const draw = (now: number) => {
      raf = 0
      fit()
      gl.uniform2f(ur, cv.width, cv.height)
      // The clouds' clock. It is the shared one (so every sky shows the same clouds) until a change begins; while the sky is turning from day to night,
      // or back, it runs many times faster, the way a time-lapse does, and falls back to normal as the change ends.
      const base = (now - CLOCK) / 1000 + 20
      if (sweep) {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
        clock = last ? clock + dt * (1 + 12 * Math.sin(Math.PI * Math.min(1, Math.max(0, sweep.current)))) : base
        last = now
      } else clock = base
      gl.uniform1f(ut, clock)
      gl.uniform1f(un, sweep ? sweep.current : 1)
      gl.uniform1f(ua, target.current)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (live.current && !still) raf = requestAnimationFrame(draw)
    }
    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw) // one frame at least, so it is there when faded in
    const ro = new ResizeObserver(() => !raf && (raf = requestAnimationFrame(draw)))
    ro.observe(cv)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      kick.current = () => {}
      // (the context is not given up here: in development the effect runs twice on the same canvas, and a lost context cannot be got back)
    }
  }, [frag, sweep])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
