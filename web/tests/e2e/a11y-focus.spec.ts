import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'
import { attachObservations, describeIssues, watchPage, type Issue } from './helpers'
import { TOUCH_DEVICE_SCALE_FACTOR } from './viewports'

// Keyboard focus guards: where document.activeElement is when a desktop window is opened, minimized, restored and closed, driven with the
// KEYBOARD (focus() + Enter, Tab, Shift+Tab), the way a keyboard user would. For each of Contact, Resume and About:
//   open      focus moves INTO the window (the window itself, which is labelled and takes focus programmatically)
//   Tab       moves to the window's own controls and Shift+Tab goes back (focus stays inside the window)
//   minimize  focus leaves the window, to its dock icon; the window is inert, so Tab never lands inside it (nor Shift+Tab)
//   restore   focus moves back into the window
//   close     focus returns to whatever opened it (the dock icon)
// And for a window opened from a link inside another window (Resume from About's "Click here to view it"), closing it returns to that link.
// The automatic opening of About on load must not steal focus (checked: nothing is focused before the first keyboard action).
//
// Keyboard models differ: Safari's default is that Tab skips buttons (only Option+Tab reaches them), so in WebKit a window of buttons has
// nothing for Tab to land on. The positive checks "Tab/Shift+Tab move between the window's controls" are therefore made in Chromium only
// (recorded in WebKit); the negative checks (Tab never lands in a minimized window) and every focus() / Enter step run in both.
//
// Measured on the phone (full screen), on a tablet in portrait (full screen, the 701-899 px range) and on the laptop (embedded in the 3D screen),
// because the window code is shared but the page is not. Each step is a soft assertion, so one run lists every step that is wrong.
// Defined only when RESPONSIVE is set (it needs a full boot per viewport):
//   RESPONSIVE=1 npx --no-install playwright test tests/e2e/a11y-focus.spec.ts --project=chromium

/**
 * The Resume window shows the PDF in the browser's own viewer. When the viewer takes over the response the browser aborts the original
 * request: Chromium reports a `chrome-extension://` request (its built-in PDF viewer) as ERR_ABORTED, WebKit reports the .pdf as
 * "Frame load interrupted". That is the browser handing over, not an application fault, so exactly these two are not counted;
 * everything else (page errors, console errors, any other failed request or HTTP error) still is, and the number ignored is recorded.
 */
const isPdfViewerHandoff = (i: Issue) => i.kind === 'requestfailed' && (/^GET chrome-extension:\/\//.test(i.text) || /\.pdf - (net::ERR_ABORTED|Frame load interrupted)$/.test(i.text))

const STAGE = 120_000
const UI = 30_000

const VIEWPORTS = [
  { name: 'phone-390', width: 390, height: 844, mode: 'full', touch: true },
  { name: 'tablet-768', width: 768, height: 1024, mode: 'full', touch: true },
  { name: 'laptop-1440', width: 1440, height: 900, mode: 'embedded', touch: false },
]

/** The windows tested: the dock name, and the window's accessible name (its title). */
const WINDOWS = [
  { dock: 'Contact', title: 'Contact' },
  { dock: 'Resume', title: 'Resume.pdf' },
  { dock: 'About', title: 'About' },
]

/** Where keyboard focus is, in one round trip. */
type Focus = { element: string; label: string | null; window: string | null; windowMinimized: boolean; inDock: boolean; insideInert: boolean }

const whereIsFocus = (page: Page): Promise<Focus> =>
  page.evaluate(() => {
    const a = document.activeElement
    if (!a || a === document.body || a === document.documentElement) return { element: 'BODY', label: null, window: null, windowMinimized: false, inDock: false, insideInert: false }
    const win = a.closest('section.win')
    return {
      element: a.tagName,
      label: (a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) || null,
      window: win?.getAttribute('aria-label') ?? null,
      windowMinimized: !!win?.classList.contains('win--min'),
      inDock: !!a.closest('nav[aria-label="Dock"]'),
      insideInert: !!a.closest('[inert]'),
    }
  })

async function soon(check: () => Promise<boolean>, timeout: number) {
  try {
    await expect.poll(check, { timeout }).toBe(true)
    return true
  } catch {
    return false
  }
}

const settle = (page: Page, ms = 600) => page.evaluate((wait) => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, wait)))), ms)

async function shot(page: Page, testInfo: TestInfo, name: string) {
  try {
    await testInfo.attach(`${name}.png`, { body: await page.screenshot(), contentType: 'image/png' })
  } catch {
    // a missing screenshot is not a finding
  }
}

if (process.env.RESPONSIVE) {
  for (const vp of VIEWPORTS) {
    test.describe(`focus ${vp.name} ${vp.width}x${vp.height}`, { tag: '@a11y' }, () => {
      test.use({ viewport: { width: vp.width, height: vp.height }, ...(vp.touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: TOUCH_DEVICE_SCALE_FACTOR } : {}) })

      test('focus follows a window as it is opened, tabbed through, minimized, restored and closed', async ({ page, browserName }, testInfo) => {
        test.setTimeout(browserName === 'chromium' ? 420_000 : 240_000)

        const issues = watchPage(page)
        const steps: Record<string, unknown> = {}
        const seen: Record<string, unknown> = { browser: browserName, viewport: vp, issues, steps }
        const tabsReachButtons = browserName !== 'webkit' // Safari's default: Tab skips buttons (see the header)
        const start = page.getByRole('button', { name: 'Start: open the laptop' })
        const dock = page.getByRole('navigation', { name: 'Dock' })
        const win = (title: string): Locator => page.locator(`section.win[aria-label="${title}"]`) // by CSS, not role: a minimized window is aria-hidden
        const dockButton = (name: string) => dock.getByRole('button', { name, exact: true })

        /** Presses Tab / Shift+Tab `n` times and reports where focus went each time. */
        const press = async (key: 'Tab' | 'Shift+Tab', n: number) => {
          const out: Focus[] = []
          for (let i = 0; i < n; i++) {
            await page.keyboard.press(key)
            out.push(await whereIsFocus(page))
          }
          return out
        }

        try {
          await page.goto('/')
          if (vp.mode === 'embedded') {
            await expect(start).toBeVisible({ timeout: STAGE })
            if (vp.touch) await start.tap()
            else await start.click()
          } // a full-screen start builds no 3D room and has no Start button
          await expect(dock).toBeVisible({ timeout: STAGE })
          await soon(() => win('About').isVisible(), UI)
          await settle(page)

          // the automatic opening of About must not have taken focus
          const initial = await whereIsFocus(page)
          steps.initial = initial
          expect.soft(initial.window, `About opened by itself and took focus: ${JSON.stringify(initial)}`).toBeNull()

          for (const w of WINDOWS) {
            await test.step(`${w.dock}: open, tab, minimize, restore, close`, async () => {
              const section = win(w.title)
              const log: Record<string, unknown> = {}
              steps[w.dock] = log

              // start from a closed window (About opened by itself)
              if (await section.count()) {
                await section.getByRole('button', { name: 'Close' }).focus()
                await page.keyboard.press('Enter')
                await expect(section).toHaveCount(0, { timeout: UI })
              }

              // open: keyboard on the dock icon
              await dockButton(w.dock).focus()
              await page.keyboard.press('Enter')
              await expect(section).toBeVisible({ timeout: UI })
              await settle(page)
              log.afterOpen = await whereIsFocus(page)
              expect.soft((log.afterOpen as Focus).window, `${w.dock}: focus after open ${JSON.stringify(log.afterOpen)}`).toBe(w.title)

              // Tab goes to the window's own controls; Shift+Tab goes back
              const tabs = await press('Tab', 2)
              log.tabs = tabs
              const back = await press('Shift+Tab', 1)
              log.shiftTab = back
              log.tabAsserted = tabsReachButtons
              if (tabsReachButtons) {
                expect.soft(tabs.map((f) => f.window), `${w.dock}: Tab stays inside the window ${JSON.stringify(tabs)}`).toEqual([w.title, w.title])
                expect.soft(back[0].window, `${w.dock}: Shift+Tab stays inside the window ${JSON.stringify(back)}`).toBe(w.title)
              }
              await shot(page, testInfo, `focus-${vp.name}-${w.dock}-1-open`)

              // minimize: keyboard on the window's Minimize button
              await section.getByRole('button', { name: 'Minimize' }).focus()
              await page.keyboard.press('Enter')
              await expect(section).toHaveClass(/win--min/, { timeout: UI })
              await settle(page)
              log.afterMinimize = await whereIsFocus(page)
              const minimized = log.afterMinimize as Focus
              expect.soft(minimized.inDock && minimized.label === w.dock, `${w.dock}: focus after minimize should be its dock icon, was ${JSON.stringify(minimized)}`).toBe(true)
              expect.soft(minimized.windowMinimized || minimized.insideInert, `${w.dock}: focus left in the minimized window ${JSON.stringify(minimized)}`).toBe(false)
              expect.soft(await section.getAttribute('inert'), `${w.dock}: the minimized window is inert`).not.toBeNull()
              const forward = await press('Tab', 3)
              const backward = await press('Shift+Tab', 3)
              log.tabsAfterMinimize = forward
              log.shiftTabsAfterMinimize = backward
              expect.soft([...forward, ...backward].filter((f) => f.windowMinimized || f.insideInert), `${w.dock}: Tab or Shift+Tab landed inside the minimized window`).toEqual([])
              await shot(page, testInfo, `focus-${vp.name}-${w.dock}-2-minimized`)

              // restore: keyboard on the dock icon again
              await dockButton(w.dock).focus()
              await page.keyboard.press('Enter')
              await expect(section).not.toHaveClass(/win--min/, { timeout: UI })
              await settle(page)
              log.afterRestore = await whereIsFocus(page)
              expect.soft((log.afterRestore as Focus).window, `${w.dock}: focus after restore ${JSON.stringify(log.afterRestore)}`).toBe(w.title)
              expect.soft(await section.getAttribute('inert'), `${w.dock}: the restored window is not inert`).toBeNull()
              await shot(page, testInfo, `focus-${vp.name}-${w.dock}-3-restored`)

              // close: keyboard on the window's Close button; focus returns to the dock icon that opened it
              await section.getByRole('button', { name: 'Close' }).focus()
              await page.keyboard.press('Enter')
              await expect(section).toHaveCount(0, { timeout: UI })
              await settle(page)
              log.afterClose = await whereIsFocus(page)
              const closed = log.afterClose as Focus
              expect.soft(closed.inDock && closed.label === w.dock, `${w.dock}: focus after close should return to its opener (the dock icon), was ${JSON.stringify(closed)}`).toBe(true)
            })
          }

          // a window opened from a link inside another window: closing it returns to that link
          await test.step('Resume opened from the link in About returns to that link', async () => {
            const about = win('About')
            const resume = win('Resume.pdf')
            await dockButton('About').focus()
            await page.keyboard.press('Enter')
            await expect(about).toBeVisible({ timeout: UI })
            const link = about.getByRole('button', { name: /Click here to view it/ })
            await link.focus()
            await page.keyboard.press('Enter')
            await expect(resume).toBeVisible({ timeout: UI })
            await settle(page)
            const opened = await whereIsFocus(page)
            expect.soft(opened.window, `Resume (from the About link): focus after open ${JSON.stringify(opened)}`).toBe('Resume.pdf')
            await resume.getByRole('button', { name: 'Close' }).focus()
            await page.keyboard.press('Enter')
            await expect(resume).toHaveCount(0, { timeout: UI })
            await settle(page)
            const closed = await whereIsFocus(page)
            steps.resumeFromLink = { opened, closed }
            expect.soft(closed.window === 'About' && closed.label === 'Click here to view it', `focus after closing Resume should return to the About link, was ${JSON.stringify(closed)}`).toBe(true)
            await shot(page, testInfo, `focus-${vp.name}-resume-from-link`)
          })

          const ignored = issues.filter(isPdfViewerHandoff)
          seen.ignoredPdfViewerHandoffs = ignored.length
          const counted = issues.filter((i) => !isPdfViewerHandoff(i))
          expect.soft(counted, describeIssues(counted)).toEqual([])
        } finally {
          await attachObservations(testInfo, `focus-${vp.name}`, seen)
        }
      })
    })
  }
}
