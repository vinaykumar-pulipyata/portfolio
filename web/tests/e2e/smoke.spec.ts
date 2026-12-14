import { expect, test, type Page } from '@playwright/test'
import { attachObservations, describeIssues, watchPage, within, type Issue } from './helpers'

// Smoke test: the page loads, the boot screen runs, the 3D room appears and the app reaches its first interactive
// stage (the closed laptop waiting for a click). It observes the app as it is: no hooks, no forced transitions.
//
// Selectors come from the application itself:
//   boot screen  <main aria-label="Loading"> (src/boot/BootScreen.tsx): "Portfolio BIOS v1.0", eight "loading <task>... ✓"
//                lines (src/boot/loading.ts BOOT_TASKS), then "boot complete"
//   3D room      <Canvas className="scene"> (src/scene/Scene.tsx) -> a <canvas> inside .scene
//   start hint   <button aria-label="Start: open the laptop"> (src/scene/ui/StartHint.tsx), shown in the 'closed'
//                stage, i.e. only after the scene has run the whole walk-in (if the scene fails, the app skips
//                straight to the title and this button never appears).
//
// Why the boot screen is observed, not asserted at a moment in time: it lasts only about 2.5 s, and in an engine that
// renders WebGL in software (Playwright's Chromium here) the page can be frozen for tens of seconds while the scene is
// built, so any check made "after goto" may run after the boot screen is gone (Report #10). A MutationObserver installed
// before the page's own scripts records it from the first moment, whatever the speed. The stable end state (the start
// button) is the primary assertion.
//
// Why the measurements are taken in ONE page.evaluate: with software rendering every round trip to the page can take
// seconds (the scene keeps the main thread busy), and the previous version spent about 28 s of its 90 s budget on them.

type BootRecord = { appeared: boolean; present: boolean; text: string; lines: string[]; appearedAt: number | null; removedAt: number | null; sawBootComplete: boolean }

type WebGLInfo = { webgl2: boolean; webgl: boolean; renderer: string | null; vendor: string | null; maxTextureSize: number | null }

type CanvasInfo = { count: number; cssWidth: number; cssHeight: number; boxWidth: number; boxHeight: number; bufferWidth: number; bufferHeight: number; devicePixelRatio: number }

type Facts = { title: string; canvas: CanvasInfo; webgl: WebGLInfo; boot: BootRecord | undefined }

type Observations = {
  browser: string
  boot?: BootRecord
  webgl?: WebGLInfo
  title?: string
  canvas?: CanvasInfo
  finalStage?: string
  durationMs?: number
  issues: Issue[]
}

/** The eight preparation steps on the boot screen, in order (src/boot/loading.ts BOOT_TASKS labels). */
const BOOT_TASK_LABELS = ['three.js engine', 'studio lighting', 'textures', 'laptop model', 'keyboard', 'desk and props', 'shaders', 'icons']

/**
 * Runs in the page before any of its own scripts. Watches the whole document for main[aria-label="Loading"] (inserted
 * later by React, so the document itself is observed, not a node that does not exist yet) and keeps a record in
 * window.__bootWatch: whether it ever appeared, the fullest text it showed, and when it appeared and was removed.
 * Once the boot screen has been removed the observer disconnects, so it costs nothing while the desktop runs.
 */
function installBootWatch() {
  const rec = { appeared: false, present: false, text: '', lines: [] as string[], appearedAt: null as number | null, removedAt: null as number | null, sawBootComplete: false }
  ;(window as unknown as { __bootWatch: typeof rec }).__bootWatch = rec
  const look = () => {
    const el = document.querySelector('main[aria-label="Loading"]')
    if (el) {
      if (!rec.appeared) {
        rec.appeared = true
        rec.appearedAt = performance.now()
      }
      rec.present = true
      const text = (el as HTMLElement).innerText ?? el.textContent ?? ''
      if (text.length >= rec.text.length) {
        rec.text = text
        rec.lines = text.split('\n').map((s) => s.trim()).filter(Boolean)
      }
      if (text.includes('boot complete')) rec.sawBootComplete = true
    } else if (rec.present) {
      rec.present = false
      rec.removedAt = performance.now()
      observer.disconnect()
    }
  }
  const observer = new MutationObserver(look)
  observer.observe(document, { childList: true, subtree: true, characterData: true })
  look()
}

/** Asks a fresh canvas for a WebGL context (diagnostics for the failure path, when the app's own canvas is not available). */
async function probeWebGL(page: Page): Promise<WebGLInfo> {
  return page.evaluate(() => {
    const c = document.createElement('canvas')
    const gl2 = c.getContext('webgl2')
    const gl = gl2 ?? (c.getContext('webgl') as WebGLRenderingContext | null)
    if (!gl) return { webgl2: false, webgl: false, renderer: null, vendor: null, maxTextureSize: null }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      webgl2: !!gl2,
      webgl: true,
      renderer: info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)),
      vendor: info ? String(gl.getParameter(info.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR)),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    }
  })
}

/**
 * Everything the test measures, in one round trip: the title, the scene canvas (how many, CSS size, layout box, buffer
 * size, pixel ratio), the WebGL context of THAT canvas (the app's own context, not a new one: asking a canvas that already
 * has a webgl2 context for 'webgl2' returns the same context) and the boot-screen record.
 */
async function measure(page: Page): Promise<Facts> {
  return page.evaluate(() => {
    const canvases = document.querySelectorAll<HTMLCanvasElement>('.scene canvas')
    const c = canvases[0]
    const box = c?.getBoundingClientRect()
    const gl = c?.getContext('webgl2') as WebGL2RenderingContext | null
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return {
      title: document.title,
      canvas: {
        count: canvases.length,
        cssWidth: c?.clientWidth ?? 0,
        cssHeight: c?.clientHeight ?? 0,
        boxWidth: box?.width ?? 0,
        boxHeight: box?.height ?? 0,
        bufferWidth: c?.width ?? 0,
        bufferHeight: c?.height ?? 0,
        devicePixelRatio: window.devicePixelRatio,
      },
      webgl: {
        webgl2: !!gl,
        webgl: !!gl,
        renderer: gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : null,
        vendor: gl ? String(gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR)) : null,
        maxTextureSize: gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : null,
      },
      boot: (window as unknown as { __bootWatch?: BootRecord }).__bootWatch,
    }
  })
}

test('the portfolio loads, boots, shows the 3D room and reaches the closed laptop', async ({ page, browserName }, testInfo) => {
  const issues = watchPage(page)
  const seen: Observations = { browser: browserName, issues }
  const t0 = Date.now()
  await page.addInitScript(installBootWatch)

  const start = page.getByRole('button', { name: 'Start: open the laptop' })

  try {
    // 1. the page loads
    const response = await page.goto('/')
    expect(response?.ok(), `GET / returned ${response?.status()}`).toBe(true)

    // 2. THE PRIMARY ASSERTION: the app reaches its stable first stage, the closed laptop with its start button.
    //    This only happens if the scene really ran the boot and the whole walk-in (see the note at the top).
    await expect(start).toBeVisible({ timeout: 60_000 })
    await expect(start).toContainText('Click the laptop to start')
    seen.finalStage = 'closed (start hint visible)'

    // 3. the page is responsive now: measure everything in one go
    const facts = await measure(page)
    seen.title = facts.title
    seen.canvas = facts.canvas
    seen.webgl = facts.webgl
    seen.boot = facts.boot

    expect(facts.title).toBe('Vinay Kumar Pulipyata | Portfolio') // index.html's <title> (it had no suffix before the meta tags were added)
    expect(facts.canvas.count, 'exactly one canvas in .scene').toBe(1)
    expect(facts.webgl, `the scene canvas has no WebGL 2 context in ${browserName}`).toMatchObject({ webgl2: true })
    expect(facts.canvas.cssWidth).toBeGreaterThan(0)
    expect(facts.canvas.cssHeight).toBeGreaterThan(0)
    expect(facts.canvas.boxWidth).toBeGreaterThan(0)
    expect(facts.canvas.boxHeight).toBeGreaterThan(0)
    expect(facts.canvas.bufferWidth).toBeGreaterThan(0)
    expect(facts.canvas.bufferHeight).toBeGreaterThan(0)

    // 4. the boot screen, as recorded by the observer from the first moment
    const boot = facts.boot
    expect(boot?.appeared, 'the boot screen (main[aria-label="Loading"]) was never seen').toBe(true)
    expect(boot?.text ?? '').toContain('Portfolio BIOS v1.0')
    const loading = (boot?.lines ?? []).filter((l) => l.startsWith('loading '))
    expect(loading.map((l) => l.replace(/^loading /, '').replace(/… .*$/, '')), 'the eight boot tasks, in order').toEqual(BOOT_TASK_LABELS)
    expect(loading.filter((l) => !l.endsWith('✓')), 'boot tasks that did not finish').toEqual([])
    expect(boot?.sawBootComplete, '"boot complete" was never shown').toBe(true)
    expect((boot?.lines ?? []).find((l) => l.startsWith('boot complete')) ?? '', 'boot finished with errors').toMatch(/^boot complete[^a-z]*$/)
    expect(boot?.present, 'the boot screen is still on screen after the start hint appeared').toBe(false)

    // 5. nothing the page reported along the way was a fault
    expect(issues, describeIssues(issues)).toEqual([])
  } finally {
    // Diagnostics are attached and printed whether the test passed or failed. Anything not yet collected is fetched
    // best-effort (bounded, because after a failure the page may be frozen or already closed).
    seen.durationMs = Date.now() - t0
    if (!seen.finalStage) seen.finalStage = (await within(start.isVisible(), 3000)) ? 'closed (start hint visible)' : 'not reached (start hint not visible)'
    if (!seen.boot || !seen.canvas || !seen.webgl || !seen.title) {
      const facts = await within(measure(page), 3000)
      seen.boot ??= facts?.boot
      seen.canvas ??= facts?.canvas
      seen.title ??= facts?.title
      seen.webgl ??= facts?.webgl.webgl2 ? facts.webgl : await within(probeWebGL(page), 3000)
    }
    await attachObservations(testInfo, 'smoke', seen)
  }
})
