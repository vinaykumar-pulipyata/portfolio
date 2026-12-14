import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { attachObservations, describeIssues, watchPage } from './helpers'
import { BOUNDARY_HEIGHT, BOUNDARY_WIDTHS, HEIGHT_PROBES, LANDSCAPE, MATRIX, TOUCH_DEVICE_SCALE_FACTOR, type Mode, type Viewport } from './viewports'

// Responsive tests (Change 0 baseline, now guards for the Change 1-3 fixes).
//
// Minimum supported width is 390 px. Three groups (sizes and expected modes in viewports.ts):
//   PRIMARY     10 viewports, one fresh page each: load -> boot -> closed laptop (measure, screenshot) -> open the laptop (tap or click the
//               real start button) -> desktop (measure, screenshot) -> change the viewport (orientation or window size) -> measure again.
//   BOUNDARY    one boot, then the window is resized through 700 / 701 / 768 / 820 / 899 / 900 px, measuring the About window each time.
//   LANDSCAPE   supplementary landscape phones and tablets (RESPONSIVE_LANDSCAPE=1); the same flow as PRIMARY.
//
// Every test is a GUARD. For each measured moment (soft assertions, so one run lists every broken guard):
//   * no page errors, console errors, failed requests or HTTP >= 400
//   * the interface mode is the expected one: full screen below 900 px (and in windows too short for the laptop screen), embedded from 900 px
//   * About is one column in full-screen mode and two in the laptop's screen
//   * no horizontal or vertical document overflow; the dock, menu bar and windows are inside the viewport
//   * every interactive control has a hit area of at least 24x24 CSS px (WCAG 2.2 SC 2.5.8), measured by what really receives the click
//     (document.elementFromPoint), converted from screen px to CSS px when the page is scaled onto the laptop's screen
//   * on touch devices every control except the three window lights has a hit area of at least 44x44 CSS px (the preferred size);
//     the window lights sit in a 38 px title bar and are 24x24 by design: they are listed in the observations, not hidden
// The smaller on-screen size of the scaled page (laptop sizes) is RECORDED (`renderedUnder24`), not asserted: it is a property of the 3D screen.
//
// Every measurement goes into `responsive-<name>-observations.json` (attachment, and one printed line `[responsive-<name> <project>] {...}`).
//
// The matrix is heavy (a fresh boot per viewport), so it is only defined when RESPONSIVE is set; the default `playwright test` is unchanged:
//   RESPONSIVE=1 npx --no-install playwright test tests/e2e/responsive.spec.ts --project=chromium
//   RESPONSIVE=1 npx --no-install playwright test tests/e2e/responsive.spec.ts --project=webkit
//   RESPONSIVE=1 RESPONSIVE_LANDSCAPE=1 ...   also runs the landscape group
//   (headed Chromium uses the GPU and is much faster; headless is software-rendered and about 7x slower)

const STAGE = 120_000 // boot and walk-in to the closed laptop; opening, title and desktop mount (conditions, they end as soon as true)
const UI = 30_000

/** Everything measured about the layout at one moment, in ONE round trip (every call to a software-rendered page costs seconds). */
async function measureLayout(page: Page) {
  return page.evaluate(() => {
    const iw = window.innerWidth
    const ih = window.innerHeight
    const round = (n: number) => Math.round(n * 10) / 10
    const boxOf = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
    }
    /** Layout size in CSS px, before any transform: what WCAG's target-size rule is about (the laptop screen warps the page, so on-screen boxes are smaller). */
    const cssSize = (el: Element) => (el instanceof HTMLElement ? { w: el.offsetWidth, h: el.offsetHeight } : { w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) })
    const outside = (b: { x: number; y: number; w: number; h: number }) => b.x < -1 || b.y < -1 || b.x + b.w > iw + 1 || b.y + b.h > ih + 1
    const visible = (el: Element) => {
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0
    }

    const doc = document.documentElement
    const ui = document.querySelector('.laptop-ui') as HTMLElement | null
    const fullUi = document.querySelector('.full-ui')
    // the portfolio is laid out at a fixed design width and warped onto the laptop's screen: how much smaller it looks on screen
    const uiScale = ui && ui.offsetWidth ? ui.getBoundingClientRect().width / ui.offsetWidth : 1
    const font = (selector: string) => {
      const el = document.querySelector(selector)
      if (!el) return null
      const css = parseFloat(getComputedStyle(el).fontSize)
      const scale = el.closest('.laptop-ui') ? uiScale : 1
      return { css, effective: round(css * scale) }
    }

    const canvas = document.querySelector('.scene canvas') as HTMLCanvasElement | null
    const canvasBox = canvas ? boxOf(canvas) : null
    const pill = document.querySelector('.hint__pill')
    let pillReceivesPointer: boolean | null = null
    if (pill) {
      const b = pill.getBoundingClientRect()
      const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
      pillReceivesPointer = !!hit && (hit === pill || pill.contains(hit))
    }

    /**
     * The area that really receives a click, found with the browser itself. Three things are kept apart:
     *   box     the button's own border box on screen (getBoundingClientRect)
     *   hit     the area that really reaches the button, found by asking elementFromPoint from the button's centre outwards and
     *           bisecting for each edge (to about 0.01 px, so a 24 px area reads 24, not 23 or 25). A ::after or padding counts,
     *           because elementFromPoint answers with the owner button, never with the pseudo-element.
     *   hitCss  hit in CSS px: the screen size divided by this control's own scale (its box on screen / its layout size), so a page scaled
     *           onto the laptop's screen, or still part-way through its opening animation, is not mistaken for a small target.
     * A control is scrolled to the middle of its window first (it may be below the fold, or only partly visible), and every scroll position is put back
     * afterwards. A control that still cannot be reached at its centre (covered, clipped) is reported as `unmeasurable`, never as 0 x 0.
     */
    const saved: Array<[Element, number, number]> = []
    const bringIntoView = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (!saved.some((s) => s[0] === p)) saved.push([p, p.scrollLeft, p.scrollTop])
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
    }
    const reaches = (el: Element, x: number, y: number) => {
      const hit = document.elementFromPoint(x, y)
      return !!hit && (hit === el || el.contains(hit))
    }
    const measureControl = (el: Element) => {
      // always centre it in its scrolling window: one that is only partly visible (its centre is, its end is clipped) would read short
      bringIntoView(el)
      const b = el.getBoundingClientRect()
      const cx = b.x + b.width / 2
      const cy = b.y + b.height / 2
      if (!reaches(el, cx, cy)) return { box: boxOf(el), hit: null, hitCss: null }
      /** Distance from the centre to the edge of the hit area along one axis (`limit` when it does not end within it: a large control). */
      const edge = (dx: number, dy: number) => {
        const limit = Math.max(b.width, b.height) / 2 + 40
        if (reaches(el, cx + dx * limit, cy + dy * limit)) return limit
        let near = 0
        let far = limit
        for (let i = 0; i < 14; i++) {
          const mid = (near + far) / 2
          if (reaches(el, cx + dx * mid, cy + dy * mid)) near = mid
          else far = mid
        }
        return near
      }
      const hit = { w: edge(-1, 0) + edge(1, 0), h: edge(0, -1) + edge(0, 1) }
      const layoutW = el instanceof HTMLElement && el.offsetWidth ? el.offsetWidth : b.width
      const layoutH = el instanceof HTMLElement && el.offsetHeight ? el.offsetHeight : b.height
      const sx = b.width / layoutW || 1
      const sy = b.height / layoutH || 1
      return { box: boxOf(el), hit: { w: round(hit.w), h: round(hit.h) }, hitCss: { w: round(hit.w / sx), h: round(hit.h / sy) } }
    }

    const controls = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"]')]
      .filter((el) => visible(el) && !el.closest('[aria-hidden="true"]')) // the contact form's honeypot is aria-hidden and out of the tab order
      .slice(0, 80)
      .map((el) => {
        const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
        const m = measureControl(el)
        return {
          name,
          light: el.classList.contains('light'),
          inline: getComputedStyle(el).display === 'inline', // a link inside a sentence: WCAG 2.5.8's inline exception applies (listed, not hidden)
          css: cssSize(el),
          ...m,
          minHit: m.hit ? Math.min(m.hit.w, m.hit.h) : null,
          minHitCss: m.hitCss ? Math.min(m.hitCss.w, m.hitCss.h) : null,
        }
      })
    for (const [p, left, top] of saved) {
      p.scrollLeft = left
      p.scrollTop = top
    }
    /** WCAG 2.5.8 sizes are whole CSS px; the page is scaled by a fraction, so a quarter of a CSS pixel of rounding is allowed. */
    const TOLERANCE = 0.25
    const size = (c: { name: string; hitCss: { w: number; h: number } | null }) => `${c.name} ${c.hitCss?.w}x${c.hitCss?.h}`

    const parts = ['.hint__pill', '.menubar', '.dock', '.win', '.laptop-ui', '.full-ui', '.desktop', '.laptop-hint', '.boot', '.title', '.wview'].flatMap((selector) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const box = boxOf(el)
        return { selector, shown: visible(el), box, outside: outside(box) }
      }),
    )

    // The About window and its grid, in CSS px (offset sizes) and as the resolved grid columns.
    const aboutWin = document.querySelector('section.win[aria-label="About"]')
    const px = (selector: string) => {
      const el = document.querySelector(selector)
      return el instanceof HTMLElement ? el.offsetWidth : null
    }
    const columns = (selector: string) => {
      const el = document.querySelector(selector)
      return el ? getComputedStyle(el).gridTemplateColumns : null
    }
    const columnCount = (value: string | null) => (value && value !== 'none' ? value.split(/\s+/).filter(Boolean).length : null)
    const aboutColumns = columns('.about')
    const originColumns = columns('.about__origin')
    const about =
      aboutWin && visible(aboutWin)
        ? {
            window: { css: cssSize(aboutWin), onScreen: boxOf(aboutWin) },
            aboutColumns,
            aboutColumnCount: columnCount(aboutColumns),
            sidebarWidth: px('.about__side'),
            mainWidth: px('.about__main'),
            originColumns,
            originColumnCount: columnCount(originColumns),
            storyWidth: originColumns ? Math.round(parseFloat(originColumns.split(/\s+/)[0])) : null,
            photoWidth: px('.about__origin figure'),
          }
        : null

    return {
      viewport: { innerWidth: iw, innerHeight: ih, devicePixelRatio: window.devicePixelRatio, visualWidth: window.visualViewport?.width ?? null, visualHeight: window.visualViewport?.height ?? null },
      input: { pointerCoarse: matchMedia('(pointer: coarse)').matches, hoverNone: matchMedia('(hover: none)').matches, portrait: matchMedia('(orientation: portrait)').matches, maxTouchPoints: navigator.maxTouchPoints },
      mode: ui ? 'embedded (.laptop-ui)' : fullUi ? 'full screen (.full-ui)' : 'neither',
      uiScale: round(uiScale),
      overflow: {
        docScrollWidth: doc.scrollWidth,
        docClientWidth: doc.clientWidth,
        docScrollHeight: doc.scrollHeight,
        docClientHeight: doc.clientHeight,
        horizontal: doc.scrollWidth > doc.clientWidth + 1,
        vertical: doc.scrollHeight > doc.clientHeight + 1,
      },
      canvas: canvas
        ? { box: canvasBox, bufferWidth: canvas.width, bufferHeight: canvas.height, megapixels: round((canvas.width * canvas.height) / 1e6), fillsViewport: !!canvasBox && Math.abs(canvasBox.w - iw) <= 1 && Math.abs(canvasBox.h - ih) <= 1 }
        : null,
      pillReceivesPointer,
      fonts: { hintPill: font('.hint__pill'), menubarTime: font('.menubar time'), windowTitle: font('.win__title'), aboutText: font('section[aria-label="About"] p') },
      about,
      unmeasurable: controls.filter((c) => !c.hit).map((c) => c.name), // visible but not reachable at their centre (covered or clipped): a finding, never 0 x 0
      under24: controls.filter((c) => c.hitCss && !c.inline && Math.min(c.hitCss.w, c.hitCss.h) < 24 - TOLERANCE).map(size), // hit area in CSS px, WCAG 2.5.8 minimum
      under44: controls.filter((c) => c.hitCss && !c.light && !c.inline && Math.min(c.hitCss.w, c.hitCss.h) < 44 - TOLERANCE).map(size), // the preferred touch size (window lights excepted, see below)
      lights: controls.filter((c) => c.light).map((c) => `${c.name} hit ${c.hitCss?.w}x${c.hitCss?.h} CSS px, ${c.hit?.w}x${c.hit?.h} on screen, button ${c.box.w}x${c.box.h} on screen`), // 24 by design, reported separately
      inlineExempt: controls.filter((c) => c.inline).map(size), // links inside text: the WCAG inline-target exception, listed so it is visible
      renderedUnder24: controls.filter((c) => c.minHit !== null && c.minHit < 24).map((c) => `${c.name} ${c.hit?.w}x${c.hit?.h}`), // on-screen size after the page is scaled onto the laptop's screen (recorded, not asserted)
      controls,
      parts,
      outsideViewport: parts.filter((p) => p.shown && p.outside).map((p) => `${p.selector} ${p.box.x},${p.box.y} ${p.box.w}x${p.box.h}`),
      criticalOutside: parts.filter((p) => ['.dock', '.menubar', '.win'].includes(p.selector) && p.shown && p.outside).map((p) => `${p.selector} ${p.box.x},${p.box.y} ${p.box.w}x${p.box.h}`),
    }
  })
}

type Layout = Awaited<ReturnType<typeof measureLayout>>

/** A screenshot as an attachment; it must never fail a measurement run. */
async function shot(page: Page, testInfo: TestInfo, name: string) {
  try {
    await testInfo.attach(`${name}.png`, { body: await page.screenshot(), contentType: 'image/png' })
  } catch {
    // a missing screenshot is not a finding
  }
}

/** True once `check` holds (within `timeout`), false otherwise: for facts that are recorded, not asserted. */
async function soon(check: () => Promise<boolean>, timeout: number) {
  try {
    await expect.poll(check, { timeout }).toBe(true)
    return true
  } catch {
    return false
  }
}

/**
 * Waits until the layout is final, so that nothing is measured while it is still moving:
 *   1. the page is in the expected mode (after a resize across the laptop-screen threshold the old page is still there for a moment);
 *   2. About is shown in that mode (the desktop is re-created and About opens itself again 0.9 s later);
 *   3. every finite animation and transition in the desktop has finished (About opens over 1.6 s, the dock slides in after a 0.3 s delay,
 *      and a dock that has not started to move is "still" too, so stillness alone is not enough);
 *   4. the dock has not moved for 8 frames.
 * It never fails: a page that does not settle is measured anyway and the guards report what they find.
 */
async function settleLayout(page: Page, mode: Mode) {
  const root = mode === 'full' ? '.full-ui' : '.laptop-ui'
  await soon(() => page.evaluate((r) => !!document.querySelector(r), root), UI)
  await soon(() => page.evaluate((r) => !!document.querySelector(`${r} section.win[aria-label="About"]`), root), UI)
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const deadline = Date.now() + 8000
        let last = ''
        let still = 0
        const tick = () => {
          const running = (document.querySelector('.desktop')?.getAnimations({ subtree: true }) ?? []).filter(
            (a) => (a.playState === 'running' || a.pending) && a.effect?.getComputedTiming().iterations !== Infinity,
          )
          const d = document.querySelector('.dock')?.getBoundingClientRect()
          const key = d ? [d.x, d.y, d.width, d.height].map((n) => Math.round(n * 2) / 2).join() : ''
          still = !running.length && key && key === last ? still + 1 : 0
          last = key
          if (still >= 8 || Date.now() > deadline) done()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
}

/**
 * The guards for one measured moment with the desktop showing. They are soft, so one run reports every broken guard, not just the first.
 * `coarse`: a touch device, where every control except the window lights must reach the preferred 44 px.
 * About is one column below 900 px (full screen) and two from 900 px, whatever the mode: a short, wide window that falls back to the
 * full-screen page still has room for two columns.
 */
function expectDesktop(label: string, l: Layout, mode: Mode, coarse: boolean) {
  expect.soft(l.mode, `${label}: interface mode`).toContain(mode === 'full' ? 'full screen' : 'embedded')
  expect.soft(l.overflow.horizontal, `${label}: horizontal overflow, scrollWidth ${l.overflow.docScrollWidth} > clientWidth ${l.overflow.docClientWidth}`).toBe(false)
  expect.soft(l.overflow.vertical, `${label}: vertical overflow, scrollHeight ${l.overflow.docScrollHeight} > clientHeight ${l.overflow.docClientHeight}`).toBe(false)
  expect.soft(l.criticalOutside, `${label}: dock, menu bar or window outside the viewport`).toEqual([])
  expect.soft(l.about, `${label}: the About window is measurable`).not.toBeNull()
  if (l.about) expect.soft(l.about.aboutColumnCount, `${label}: About grid columns (${l.about.aboutColumns}); the story column is ${l.about.storyWidth}px`).toBe(l.viewport.innerWidth < 900 ? 1 : 2)
  expect.soft(l.unmeasurable, `${label}: visible controls that cannot be reached at their centre (covered or clipped)`).toEqual([])
  expect.soft(l.under24, `${label}: controls with a hit area under 24x24 CSS px (WCAG 2.5.8; inline links in text excepted: ${l.inlineExempt.join('; ') || 'none'})`).toEqual([])
  if (coarse) expect.soft(l.under44, `${label}: controls under 44x44 CSS px on a touch device (window lights excepted: ${l.lights.join('; ')})`).toEqual([])
}

/** The guards for every moment: no errors, no failed requests, no document overflow. */
function expectHealthy(issues: ReturnType<typeof watchPage>, layouts: Record<string, Layout | undefined>) {
  expect.soft(issues, describeIssues(issues)).toEqual([]) // JS errors, console errors, failed requests, HTTP >= 400
  for (const [label, l] of Object.entries(layouts)) {
    if (!l) continue
    expect.soft(l.overflow.horizontal, `horizontal overflow ${label}: scrollWidth ${l.overflow.docScrollWidth} > clientWidth ${l.overflow.docClientWidth}`).toBe(false)
    expect.soft(l.overflow.vertical, `vertical overflow ${label}: scrollHeight ${l.overflow.docScrollHeight} > clientHeight ${l.overflow.docClientHeight}`).toBe(false)
  }
}

/** The tests for one viewport: boot, open the laptop, measure; change the viewport, measure again. */
function defineViewport(vp: Viewport, group: string) {
  test.describe(`${group} ${vp.name} ${vp.width}x${vp.height}`, { tag: '@responsive' }, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, ...(vp.touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: TOUCH_DEVICE_SCALE_FACTOR } : {}) })

    test('boots, opens the laptop, reaches the desktop and survives a viewport change', async ({ page, browserName }, testInfo) => {
      // Chromium headless renders WebGL in software (Reports #10 and #17); headed Chromium and WebKit use the GPU and finish far sooner.
      test.setTimeout(browserName === 'chromium' ? 420_000 : 180_000)

      const issues = watchPage(page)
      const seen: Record<string, unknown> = { browser: browserName, viewport: vp, issues }
      const t0 = Date.now()
      const start = page.getByRole('button', { name: 'Start: open the laptop' })
      const dock = page.getByRole('navigation', { name: 'Dock' })
      const about = page.getByRole('region', { name: 'About', exact: true })

      try {
        // 1. load, boot and the walk-in end at the closed laptop
        const response = await page.goto('/')
        expect(response?.ok(), `GET / returned ${response?.status()}`).toBe(true)
        // A window too small for the laptop's screen (a mode 'full' start) never builds the 3D room: no boot, no closed laptop, no Start
        // button; the title and then the desktop come straight up (App.tsx, NO_SCENE).
        const hasRoom = vp.mode === 'embedded'
        // The mode is decided when the page loads: a full-screen start stays full screen when the window grows (a tablet turned to landscape).
        const thenMode: Mode = hasRoom ? vp.then.mode : 'full'
        let closed: Layout | null = null
        if (hasRoom) {
          await expect(start).toBeVisible({ timeout: STAGE })
          seen.reached = 'closed laptop'
          closed = await measureLayout(page)
          seen.closed = { ...closed, matchesRequestedViewport: closed.viewport.innerWidth === vp.width && closed.viewport.innerHeight === vp.height }
          await shot(page, testInfo, `${vp.name}-1-closed`)
        }

        // 2. open the laptop with the real control: a tap on touch devices, a click with a mouse
        if (hasRoom) {
          if (vp.touch) await start.tap()
          else await start.click()
        }
        await expect(dock).toBeVisible({ timeout: STAGE })
        seen.reached = 'desktop (dock visible)'
        const aboutVisible = await soon(() => about.isVisible(), UI)
        await settleLayout(page, vp.mode)
        const desktop: Layout = await measureLayout(page)
        seen.desktop = { ...desktop, aboutVisible }
        await shot(page, testInfo, `${vp.name}-2-desktop`)

        // 3. change the viewport (orientation, or a smaller window). Crossing into or out of the laptop's screen re-creates the desktop and
        //    About opens by itself again, so wait for that and for the layout to stop moving before measuring.
        const resized = await page.setViewportSize({ width: vp.then.width, height: vp.then.height }).then(
          () => soon(async () => (await page.evaluate(() => window.innerWidth)) === vp.then.width, 15_000),
          () => false,
        )
        await settleLayout(page, thenMode)
        const dockVisible = await soon(() => dock.isVisible(), UI)
        const aboutStillVisible = await soon(() => about.isVisible(), UI)
        const after: Layout = await measureLayout(page)
        seen.afterChange = { label: vp.then.label, requested: `${vp.then.width}x${vp.then.height}`, applied: resized, dockVisible, aboutVisible: aboutStillVisible, ...after }
        await shot(page, testInfo, `${vp.name}-3-after-${vp.then.label.replace(/\s+/g, '-')}`)

        // 4. guards
        if (closed) expect.soft(closed.canvas, 'the 3D canvas exists in the closed-laptop stage').not.toBeNull()
        else expect.soft(desktop.canvas, 'a full-screen start builds no 3D canvas').toBeNull()
        expect.soft(aboutVisible, 'the About window opens by itself on the desktop').toBe(true)
        expect.soft(resized && dockVisible, 'the dock is shown after the viewport change').toBe(true)
        expect.soft(aboutStillVisible, 'the About window is shown after the viewport change').toBe(true)
        expectHealthy(issues, { ...(closed ? { 'at the closed laptop': closed } : {}), 'on the desktop': desktop, [`after the change to ${vp.then.width}x${vp.then.height}`]: after })
        expectDesktop(`${vp.width}x${vp.height}`, desktop, vp.mode, vp.touch)
        expectDesktop(`after the change to ${vp.then.width}x${vp.then.height}`, after, thenMode, vp.touch)
      } finally {
        seen.durationMs = Date.now() - t0
        await attachObservations(testInfo, `responsive-${vp.name}`, seen)
      }
    })
  })
}

if (process.env.RESPONSIVE) {
  for (const vp of MATRIX) defineViewport(vp, 'primary')

  if (process.env.RESPONSIVE_LANDSCAPE) {
    for (const vp of LANDSCAPE) defineViewport(vp, 'landscape')
  }

  // ---- breakpoint boundary probes: one boot, then the window is resized through the widths ----
  test.describe('boundary probes (700 / 701 / 768 / 820 / 899 / 900)', { tag: '@responsive' }, () => {
    test.use({ viewport: { width: BOUNDARY_WIDTHS[0], height: BOUNDARY_HEIGHT } })

    test('resizing through the breakpoints keeps the About window single-column below 900 px and usable', async ({ page, browserName }, testInfo) => {
      test.setTimeout(browserName === 'chromium' ? 420_000 : 180_000)

      const issues = watchPage(page)
      const seen: Record<string, unknown> = { browser: browserName, widths: BOUNDARY_WIDTHS, height: BOUNDARY_HEIGHT, issues }
      const dock = page.getByRole('navigation', { name: 'Dock' })
      const about = page.getByRole('region', { name: 'About', exact: true })

      try {
        const response = await page.goto('/')
        expect(response?.ok(), `GET / returned ${response?.status()}`).toBe(true)
        // it starts at 700 px wide: a full-screen start, so there is no room and no Start button (see above)
        await expect(dock).toBeVisible({ timeout: STAGE })
        await soon(() => about.isVisible(), UI)

        const byWidth: Record<number, Layout> = {}
        for (const w of BOUNDARY_WIDTHS) {
          if (w !== BOUNDARY_WIDTHS[0]) {
            await page.setViewportSize({ width: w, height: BOUNDARY_HEIGHT })
            await soon(async () => (await page.evaluate(() => window.innerWidth)) === w, 15_000)
          }
          // the page started at 700 px, full screen with no 3D room: it stays full screen at every width (no swap at 900), with the windows filling it
          await settleLayout(page, 'full')
          byWidth[w] = await measureLayout(page)
          await shot(page, testInfo, `boundary-${w}`)
        }
        // the same page, now a window wide enough for the laptop's screen but of different heights: still full screen (it never had the room)
        const byHeight: Record<number, Layout> = {}
        for (const h of HEIGHT_PROBES.heights) {
          await page.setViewportSize({ width: HEIGHT_PROBES.width, height: h })
          await soon(async () => (await page.evaluate(() => window.innerHeight)) === h, 15_000)
          await settleLayout(page, 'full')
          byHeight[h] = await measureLayout(page)
          await shot(page, testInfo, `boundary-${HEIGHT_PROBES.width}x${h}`)
        }
        seen.byHeight = Object.fromEntries(Object.entries(byHeight).map(([h, m]) => [h, { mode: m.mode, uiScale: m.uiScale, overflow: m.overflow, about: m.about, criticalOutside: m.criticalOutside, under24: m.under24, unmeasurable: m.unmeasurable }]))
        seen.byWidth = Object.fromEntries(
          Object.entries(byWidth).map(([w, m]) => [w, { mode: m.mode, uiScale: m.uiScale, overflow: m.overflow, about: m.about, under24: m.under24, under44: m.under44, lights: m.lights, canvas: m.canvas }]),
        )

        expectHealthy(issues, Object.fromEntries(BOUNDARY_WIDTHS.map((w) => [`at ${w}px`, byWidth[w]])))
        for (const w of BOUNDARY_WIDTHS) expectDesktop(`${w}x${BOUNDARY_HEIGHT}`, byWidth[w], 'full', false)
        expectHealthy(issues, Object.fromEntries(HEIGHT_PROBES.heights.map((h) => [`at ${HEIGHT_PROBES.width}x${h}`, byHeight[h]])))
        for (const h of HEIGHT_PROBES.heights) expectDesktop(`${HEIGHT_PROBES.width}x${h}`, byHeight[h], 'full', false)
      } finally {
        await attachObservations(testInfo, 'responsive-boundary', seen)
      }
    })
  })
}
