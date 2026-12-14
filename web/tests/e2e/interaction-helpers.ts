import { expect, type Locator, type Page } from '@playwright/test'

// Helpers shared by the interaction specs (window-apps.spec.ts, laptop-frame.spec.ts). The older specs keep their own copies on purpose:
// they are not touched by this change.

export type Mode = 'full' | 'embedded'

export const STAGE = 120_000 // boot and walk-in to the closed laptop
export const UI = 30_000

/** True once `check` holds (within `timeout`), false otherwise: for facts that are recorded, not asserted. */
export async function soon(check: () => Promise<boolean>, timeout: number) {
  try {
    await expect.poll(check, { timeout }).toBe(true)
    return true
  } catch {
    return false
  }
}

/**
 * Waits until the layout is final, so that nothing is measured while it is still moving: the page is in the expected mode, About is shown
 * in that mode (the desktop is re-created when the mode changes and About opens itself again), every finite animation and transition in
 * the desktop has finished, and the dock has not moved for 8 frames. It never fails: a page that does not settle is measured anyway.
 */
export async function settleLayout(page: Page, mode: Mode) {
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

/** Loads the page, opens the laptop with the real start control and waits for the desktop (About open, layout settled). */
export async function bootToDesktop(page: Page, opts: { touch: boolean; mode: Mode }) {
  const start = page.getByRole('button', { name: 'Start: open the laptop' })
  await page.goto('/')
  // a full-screen start (a window too small for the laptop's screen) builds no 3D room, so there is no Start button
  if (opts.mode === 'embedded') {
    await expect(start).toBeVisible({ timeout: STAGE })
    if (opts.touch) await start.tap()
    else await start.click()
  }
  await expect(page.getByRole('navigation', { name: 'Dock' })).toBeVisible({ timeout: STAGE })
  await settleLayout(page, opts.mode)
}

/** A tap on a touch device, a click with a mouse. */
export const press = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click())

/** A window by its accessible name (CSS, not role: a minimized window is aria-hidden). */
export const windowNamed = (page: Page, title: string) => page.locator(`section.win[aria-label="${title}"]`)
