import { expect, test } from '@playwright/test'
import { attachObservations, describeIssues, watchPage, within } from './helpers'

// Navigation test: from the closed laptop to the portfolio desktop, through the real, accessible controls.
//
// The journey (src/App.tsx stages): boot -> walk-in -> 'closed' -> 'opening' -> 'title' -> 'desktop'.
//   start hint   <button aria-label="Start: open the laptop"> (src/scene/ui/StartHint.tsx); it renders only in the
//                'closed' and 'away' stages, so it disappears as soon as the laptop starts to open
//   title        <main class="title"> with an <h1> "Vinay Kumar Pulipyata / Portfolio" (src/title/TitleScreen.tsx);
//                shown for about 2 s, faded, then removed: TRANSIENT, so it is observed, not asserted live
//   desktop      <nav aria-label="Dock"> with buttons named About, Resume, Terminal, Contact, Settings (src/desktop/Dock.tsx),
//                <header class="menubar"> (role banner) with "VKP" (src/desktop/MenuBar.tsx), and the About window,
//                which opens by itself shortly after the desktop mounts: <section aria-label="About"> (role region)
//
// The laptop is opened with its accessible button, not by clicking the 3D laptop at coordinates. The portfolio is drawn
// inside the laptop's screen with a CSS 3D transform, so this test only checks that things are visible, not clicks on them.

type TitleRecord = { appeared: boolean; present: boolean; text: string; appearedAt: number | null; removedAt: number | null }

/** Runs in the page before its own scripts: records the (transient) title screen from the first moment, then disconnects once it is gone. */
function installTitleWatch() {
  const rec = { appeared: false, present: false, text: '', appearedAt: null as number | null, removedAt: null as number | null }
  ;(window as unknown as { __titleWatch: typeof rec }).__titleWatch = rec
  const look = () => {
    const el = document.querySelector('main.title')
    if (el) {
      if (!rec.appeared) {
        rec.appeared = true
        rec.appearedAt = performance.now()
      }
      rec.present = true
      const text = (el as HTMLElement).innerText ?? el.textContent ?? ''
      if (text.length >= rec.text.length) rec.text = text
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

const DOCK_BUTTONS = ['About', 'Resume', 'Terminal', 'Contact', 'Settings']

// Explicit waits for the app's own transitions. Chromium renders WebGL in software here (Reports #10 and #12), so the scene
// build alone takes about 40 s and every later step is slow; these are conditions, not sleeps, and they end as soon as true.
const STAGE_TIMEOUT = 120_000 // boot + walk-in to the closed laptop (about 48 s seen in Chromium, so 60 s would be thin); opening + title + desktop mount
const UI_TIMEOUT = 30_000 // things that appear once the desktop is up

test('opens the laptop, passes the title screen and reaches the portfolio desktop', async ({ page, browserName }, testInfo) => {
  // Chromium only: software-rendered WebGL (SwiftShader) makes this journey take well over the default 90 s.
  test.slow(browserName === 'chromium', 'Chromium renders WebGL in software here; scene build alone takes about 40 s')

  const issues = watchPage(page)
  const seen: Record<string, unknown> = { browser: browserName, issues }
  const t0 = Date.now()
  await page.addInitScript(installTitleWatch)

  const start = page.getByRole('button', { name: 'Start: open the laptop' })
  const dock = page.getByRole('navigation', { name: 'Dock' })

  try {
    // 1. navigate; the boot runs by itself and the walk-in follows
    const response = await page.goto('/')
    expect(response?.ok(), `GET / returned ${response?.status()}`).toBe(true)

    // 2. the closed laptop is waiting: its start button is visible
    await expect(start).toBeVisible({ timeout: STAGE_TIMEOUT })
    seen.reached = 'closed (start hint visible)'

    // 3. open the laptop with the real control, and the hint steps away (the stage is 'opening')
    await start.click()
    await expect(start).toBeHidden({ timeout: UI_TIMEOUT })
    seen.reached = 'opening (start hint gone)'

    // 4. PRIMARY END STATE: the camera leans in, the title shows by itself, and the desktop's dock appears
    await expect(dock).toBeVisible({ timeout: STAGE_TIMEOUT })
    seen.reached = 'desktop (dock visible)'

    // 5. the dock holds exactly the five buttons, in order (their accessible names)
    await expect
      .poll(() => dock.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))), { message: 'dock button names', timeout: UI_TIMEOUT })
      .toEqual(DOCK_BUTTONS)

    // 6. the menu bar (role banner) carries the VKP logo
    await expect(page.getByRole('banner')).toContainText('VKP', { timeout: UI_TIMEOUT })

    // 7. the About window opens by itself after the desktop mounts
    await expect(page.getByRole('region', { name: 'About', exact: true })).toBeVisible({ timeout: UI_TIMEOUT })
    seen.reached = 'desktop (dock, menu bar and About window visible)'

    // 8. the title screen was shown on the way and has gone: recorded by the observer, so its 2 s life cannot be missed
    const readTitle = () => page.evaluate(() => (window as unknown as { __titleWatch?: TitleRecord }).__titleWatch)
    await expect.poll(async () => (await readTitle())?.present, { message: 'the title screen is gone once the desktop is up', timeout: UI_TIMEOUT }).toBe(false)
    const title = await readTitle()
    seen.title = title
    expect(title?.appeared, 'the title screen (main.title) was never seen').toBe(true)
    expect(title?.text ?? '').toContain('Vinay Kumar Pulipyata')
    expect(title?.text ?? '').toContain('Portfolio')

    // 9. nothing the page reported along the way was a fault
    expect(issues, describeIssues(issues)).toEqual([])
  } finally {
    // Reported whether the test passed or failed; whatever is still missing is fetched best-effort and bounded.
    seen.durationMs = Date.now() - t0
    if (!seen.title) seen.title = await within(page.evaluate(() => (window as unknown as { __titleWatch?: TitleRecord }).__titleWatch), 3000)
    await attachObservations(testInfo, 'navigation', seen)
  }
})