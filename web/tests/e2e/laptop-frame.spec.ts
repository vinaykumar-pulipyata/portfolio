import { expect, test, type Page } from '@playwright/test'
import { attachObservations, describeIssues, watchPage } from './helpers'
import { bootToDesktop, settleLayout, soon, UI, type Mode } from './interaction-helpers'

// Regression test for the stale transform on the laptop frame (Change 5, defect D2).
//
// LaptopFrame (src/LaptopFrame.tsx) reuses ONE <div> for the page: on the laptop's screen (class `laptop-ui`) and full screen (class `full-ui`).
// While embedded, a frame loop writes the page's matrix3d warp straight into that element's inline style (React does not know about it).
// Before the fix nothing cleared it when the window became too small for the laptop's screen, so the full-screen page kept the last warp:
// black, shrunk and shifted. This test drives the real application through that and back:
//   1. embedded: the frame has an inline matrix3d transform and sits inside the window as a scaled screen
//   2. the window becomes too small (too narrow, then too short): full-screen mode
//   3. once it has settled: the inline transform is gone, the computed transform is none, the page fills the window exactly and the menu bar
//      and dock are where a full-screen page puts them
//   4. back to the laptop size: the page is embedded again and the warp is written again
// The two ways out are tested: narrower than 900 px, and shorter than 518 px (the height rule in screenFit.ts, 518 px).
//
//   RESPONSIVE=1 npx --no-install playwright test tests/e2e/laptop-frame.spec.ts --project=chromium

const EMBEDDED = { width: 1440, height: 900 }
const LEGS: { label: string; to: { width: number; height: number } }[] = [
  { label: 'too narrow (800x600, below 900 px)', to: { width: 800, height: 600 } },
  { label: 'too short (1440x517, below the 518 px height rule)', to: { width: 1440, height: 517 } },
]

type Frame = { cls: string | null; inlineTransform: string | null; computedTransform: string | null; rect: { x: number; y: number; w: number; h: number } | null; sameNode: boolean; viewport: { w: number; h: number } }

/** The page's frame, whichever mode it is in. `remember` keeps a handle on the very element, to show that it is reused across the modes. */
const frame = (page: Page, remember = false): Promise<Frame> =>
  page.evaluate((keep) => {
    const w = window as unknown as { __frameEl?: Element }
    const el = document.querySelector('.laptop-ui, .full-ui') as HTMLElement | null
    if (keep && el) w.__frameEl = el
    const r = el?.getBoundingClientRect()
    return {
      cls: el?.className ?? null,
      inlineTransform: el ? el.style.transform : null,
      computedTransform: el ? getComputedStyle(el).transform : null,
      rect: r ? { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 } : null,
      sameNode: !!el && w.__frameEl === el,
      viewport: { w: window.innerWidth, h: window.innerHeight },
    }
  }, remember)

/** Resizes and waits until the window really has that size and the page has settled in the given mode. */
async function resizeTo(page: Page, size: { width: number; height: number }, mode: Mode) {
  await page.setViewportSize(size)
  await soon(() => page.evaluate((s) => window.innerWidth === s.width && window.innerHeight === s.height, size), 15_000)
  await settleLayout(page, mode)
}

if (process.env.RESPONSIVE) {
  test.describe('laptop frame transform', { tag: '@laptop-frame' }, () => {
    test.use({ viewport: EMBEDDED })

    test('leaving the laptop screen clears the warp, and the laptop screen works again afterwards', async ({ page, browserName }, testInfo) => {
      test.setTimeout(browserName === 'chromium' ? 420_000 : 240_000)

      const issues = watchPage(page)
      const seen: Record<string, unknown> = { browser: browserName, issues }

      try {
        await bootToDesktop(page, { touch: false, mode: 'embedded' })

        // 1. embedded: the expected warp
        const embedded = await frame(page, true)
        seen.embedded = embedded
        expect.soft(embedded.cls, 'the page is on the laptop screen').toContain('laptop-ui')
        expect.soft(embedded.inlineTransform, 'the frame carries the matrix3d warp written by the frame loop').toMatch(/^matrix3d\(/)
        expect.soft(embedded.rect && embedded.rect.w < embedded.viewport.w && embedded.rect.h < embedded.viewport.h, `the embedded page is a scaled screen inside the window ${JSON.stringify(embedded.rect)}`).toBe(true)

        for (const leg of LEGS) {
          await test.step(leg.label, async () => {
            const log: Record<string, unknown> = {}
            seen[leg.label] = log

            // 2 + 3. full-screen mode, settled
            await resizeTo(page, leg.to, 'full')
            const full = await frame(page)
            log.full = full
            expect.soft(full.cls, 'the page is in full-screen mode').toContain('full-ui')
            expect.soft(full.cls, 'the page has left the laptop screen').not.toContain('laptop-ui')
            expect.soft(full.sameNode, 'it is the very same element that carried the warp (the case that used to go wrong)').toBe(true)
            expect.soft(full.inlineTransform, 'the stale inline transform has been cleared').toBe('')
            expect.soft(full.computedTransform, 'no transform applies to the full-screen page').toBe('none')
            // The frame itself is a plain wrapper with no size of its own; the desktop inside it is position: fixed with inset 0, so it fills
            // the window only when no transform applies to the frame (a transformed ancestor would become its containing block and warp it).
            const desktop = await page.evaluate(() => {
              const b = document.querySelector('.full-ui .desktop')?.getBoundingClientRect()
              return b ? { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 } : null
            })
            log.desktop = desktop
            expect.soft(desktop, 'the full-screen desktop fills the window exactly').toEqual({ x: 0, y: 0, w: leg.to.width, h: leg.to.height })

            // the menu bar spans the window at the top; the dock is inside the window, centred at the bottom
            const parts = await page.evaluate(() => {
              const r = (s: string) => {
                const b = document.querySelector(s)?.getBoundingClientRect()
                return b ? { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom) } : null
              }
              return { menubar: r('.menubar'), dock: r('.dock'), win: r('section.win[aria-label="About"]') }
            })
            log.parts = parts
            expect.soft(parts.menubar && { left: parts.menubar.left, right: parts.menubar.right, top: parts.menubar.top }, 'the menu bar spans the window at the top').toEqual({ left: 0, right: leg.to.width, top: 0 })
            expect.soft(parts.dock && parts.dock.left >= 0 && parts.dock.right <= leg.to.width && parts.dock.bottom <= leg.to.height, `the dock is inside the window ${JSON.stringify(parts.dock)}`).toBe(true)
            expect.soft(Math.abs(((parts.dock?.left ?? 0) + (parts.dock?.right ?? 0)) / 2 - leg.to.width / 2), 'the dock is centred').toBeLessThanOrEqual(1.5)
            expect.soft(parts.win && parts.win.left >= 0 && parts.win.right <= leg.to.width && parts.win.bottom <= leg.to.height, `About is inside the window ${JSON.stringify(parts.win)}`).toBe(true)
            await testInfo.attach(`laptop-frame-${leg.to.width}x${leg.to.height}.png`, { body: await page.screenshot(), contentType: 'image/png' })

            // 4. back on the laptop's screen
            await resizeTo(page, EMBEDDED, 'embedded')
            const back = await frame(page, true)
            log.back = back
            expect.soft(back.cls, 'the page is on the laptop screen again').toContain('laptop-ui')
            expect.soft(back.inlineTransform, 'the warp is written again').toMatch(/^matrix3d\(/)
            expect.soft(back.rect && back.rect.w < back.viewport.w && back.rect.h < back.viewport.h, `the page is a scaled screen inside the window again ${JSON.stringify(back.rect)}`).toBe(true)
            await expect(page.getByRole('navigation', { name: 'Dock' })).toBeVisible({ timeout: UI })
          })
        }

        expect.soft(issues, describeIssues(issues)).toEqual([])
      } finally {
        await attachObservations(testInfo, 'laptop-frame', seen)
      }
    })
  })
}
