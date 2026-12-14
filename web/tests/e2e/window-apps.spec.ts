import { expect, test } from '@playwright/test'
import { attachObservations, describeIssues, watchPage, type Issue } from './helpers'
import { bootToDesktop, press, settleLayout, UI, windowNamed, type Mode } from './interaction-helpers'
import { TOUCH_DEVICE_SCALE_FACTOR } from './viewports'

// What a visitor can DO in the Terminal, Contact and Resume windows, at the phone baseline and at tablet, laptop and desktop sizes.
// Text is checked too: on a touch device every field the visitor types into is at least 16 px (iOS Safari zooms the page when a smaller
// one takes focus), and the Contact character counter has WCAG AA contrast (4.5:1) against the background it is really drawn on.
//   Terminal  open from the dock; the input has focus; `help` prints the command list; the input keeps focus and is emptied; an unknown
//             command gives the application's own error; `echo` works; the `help` rows wrap with a hanging indent and the pane never
//             scrolls sideways; minimize makes the window inert, restore gives focus back to the input.
//   Contact   open from the dock; name, email and message accept input and the counter follows; Send Message, the copy button, the email
//             link and the GitHub / LinkedIn links are reachable and big enough; nothing overflows.
//   Resume    open from the dock; "Open in new tab" stays on one line, the file name is cut short with an ellipsis instead, nothing overlaps,
//             nothing overflows, the buttons are big enough.
//
// NOTHING IS SENT. Contact's form has no endpoint (profile.formEndpoint is empty), so pressing Send, or Enter in a field, would set
// window.location to a mailto: link, which is an external action. These tests never press Send, never press Enter in the form and click
// neither the copy button (it writes to the clipboard) nor the social links (they open new tabs). They assert instead that no status
// message appeared, the page did not navigate and no request left the app. Nothing is mocked or intercepted.
//
// Defined only when RESPONSIVE is set (a full boot per viewport):
//   RESPONSIVE=1 npx --no-install playwright test tests/e2e/window-apps.spec.ts --project=chromium

const VIEWPORTS: { name: string; width: number; height: number; touch: boolean; mode: Mode }[] = [
  { name: 'phone-390', width: 390, height: 844, touch: true, mode: 'full' },
  { name: 'phone-430', width: 430, height: 932, touch: true, mode: 'full' },
  { name: 'tablet-768', width: 768, height: 1024, touch: true, mode: 'full' },
  { name: 'laptop-1280', width: 1280, height: 720, touch: false, mode: 'embedded' },
  { name: 'laptop-1440', width: 1440, height: 900, touch: false, mode: 'embedded' },
]

/** The PDF viewer takes over the response when Resume opens and the browser aborts the original request: not an application fault (see a11y-focus.spec.ts). */
const isPdfViewerHandoff = (i: Issue) => i.kind === 'requestfailed' && (/^GET chrome-extension:\/\//.test(i.text) || /\.pdf - (net::ERR_ABORTED|Frame load interrupted)$/.test(i.text))

if (process.env.RESPONSIVE) {
  for (const vp of VIEWPORTS) {
    test.describe(`window apps ${vp.name} ${vp.width}x${vp.height}`, { tag: '@apps' }, () => {
      test.use({ viewport: { width: vp.width, height: vp.height }, ...(vp.touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: TOUCH_DEVICE_SCALE_FACTOR } : {}) })

      test('Terminal, Contact and Resume work and fit', async ({ page, browserName }, testInfo) => {
        test.setTimeout(browserName === 'chromium' ? 420_000 : 240_000)

        const issues = watchPage(page)
        const seen: Record<string, unknown> = { browser: browserName, viewport: vp, issues }
        const dock = page.getByRole('navigation', { name: 'Dock' })
        const open = (name: string) => press(dock.getByRole('button', { name, exact: true }), vp.touch)
        const origin = new URL(testInfo.project.use.baseURL ?? 'http://localhost:5173').origin
        const outside: string[] = []
        page.on('request', (r) => {
          if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && !r.url().startsWith('chrome-extension:')) outside.push(r.url())
        })

        try {
          await bootToDesktop(page, vp)
          const startUrl = page.url()

          // ---------------------------------------------------------------- Terminal
          await test.step('Terminal', async () => {
            const log: Record<string, unknown> = {}
            seen.terminal = log
            await open('Terminal')
            const term = windowNamed(page, 'Terminal')
            await expect(term).toBeVisible({ timeout: UI })
            await settleLayout(page, vp.mode)
            const input = term.getByRole('textbox', { name: 'Terminal input' })
            const output = term.getByRole('log')
            const listHeadings = output.getByText('Available commands:')

            // opening: focus is in the input, and the list of commands is already printed (as if `help` had just been typed)
            await expect(input, 'the input has focus when Terminal opens').toBeFocused()
            await expect(listHeadings).toHaveCount(1)

            // `help`
            await input.pressSequentially('help')
            await input.press('Enter')
            await expect(listHeadings, '`help` prints the list again').toHaveCount(2)
            await expect(output).toContainText('open my GitHub in a new tab')
            await expect(output).toContainText('Tip: press Tab to complete')
            await expect(input, 'the input keeps focus after Enter').toBeFocused()
            await expect(input, 'the input is emptied after Enter').toHaveValue('')

            // a command the terminal does not know: its own message, in the error colour
            await input.pressSequentially('frobnicate')
            await input.press('Enter')
            await expect(output.locator('.term__line--err')).toContainText("zsh: command not found: frobnicate  (type 'help')")
            await expect(input).toBeFocused()

            // a command with an argument
            await input.pressSequentially('echo hello world')
            await input.press('Enter')
            await expect(output.locator('.term__line--out').filter({ hasText: /^hello world$/ })).toHaveCount(1)
            await expect(input).toBeFocused()

            // on a touch device the line the visitor types on is at least 16 px (no iOS focus zoom); the output stays at its dense size
            const typing = await term.evaluate((win) => ({
              input: parseFloat(getComputedStyle(win.querySelector('.term__input') as Element).fontSize),
              prompt: parseFloat(getComputedStyle(win.querySelector('.term__prompt') as Element).fontSize),
              output: parseFloat(getComputedStyle(win.querySelector('.term__line') as Element).fontSize),
              coarse: matchMedia('(pointer: coarse)').matches,
            }))
            log.typing = typing
            if (vp.touch) {
              expect.soft(typing.coarse, 'a touch viewport reports a coarse pointer').toBe(true)
              expect.soft(typing.input, 'the Terminal input is at least 16 px on touch').toBeGreaterThanOrEqual(16)
              expect.soft(typing.prompt, 'the prompt matches the input').toBe(typing.input)
            }

            // readable at this width: the `help` rows wrap with a hanging indent and the pane never scrolls sideways
            const layout = await term.evaluate((win) => {
              const pane = win.querySelector('.term') as HTMLElement
              const row = [...win.querySelectorAll('.term__line--cols')].find((r) => r.textContent?.includes('open my GitHub')) as HTMLElement | undefined
              let lines = 0
              const lefts: number[] = []
              if (row) {
                const range = document.createRange()
                range.selectNodeContents(row)
                const byTop = new Map<number, number>()
                for (const r of range.getClientRects()) {
                  const top = Math.round(r.top)
                  byTop.set(top, Math.min(byTop.get(top) ?? Infinity, r.left))
                }
                lines = byTop.size
                lefts.push(...[...byTop.entries()].sort((a, b) => a[0] - b[0]).map((e) => Math.round(e[1] * 10) / 10))
              }
              return { hasColumnRow: !!row, lines, lefts, paneScrollWidth: pane.scrollWidth, paneClientWidth: pane.clientWidth, docScrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }
            })
            log.layout = layout
            expect.soft(layout.hasColumnRow, 'the help rows are laid out as columns').toBe(true)
            expect.soft(layout.paneScrollWidth, 'the terminal pane does not scroll sideways').toBeLessThanOrEqual(layout.paneClientWidth + 1)
            expect.soft(layout.docScrollWidth, 'the page does not scroll sideways').toBeLessThanOrEqual(layout.innerWidth + 1)
            if (layout.lines > 1) {
              // wrapped: every continuation line starts well to the right of the first line, all at the same place (under the description)
              const [first, ...rest] = layout.lefts
              expect.soft(Math.min(...rest) - first, `a wrapped help row is indented under its description ${JSON.stringify(layout.lefts)}`).toBeGreaterThan(50)
              expect.soft(Math.max(...rest) - Math.min(...rest), `the continuation lines line up ${JSON.stringify(layout.lefts)}`).toBeLessThan(1.5)
            }
            await testInfo.attach(`apps-${vp.name}-terminal.png`, { body: await page.screenshot(), contentType: 'image/png' })

            // minimize: the window is inert and Tab never lands in it; restore: it is live again and the input has focus
            await press(term.getByRole('button', { name: 'Minimize' }), vp.touch)
            await expect(term).toHaveClass(/win--min/)
            await expect(term, 'a minimized Terminal is inert').toHaveAttribute('inert', '')
            const inside: string[] = []
            for (let i = 0; i < 4; i++) {
              await page.keyboard.press('Tab')
              const stop = await page.evaluate(() => {
                const a = document.activeElement
                return a?.closest('section.win.win--min, [inert]') ? `${a.tagName}:${a.getAttribute('aria-label')}` : null
              })
              if (stop) inside.push(stop)
            }
            log.tabStopsInsideMinimized = inside
            expect.soft(inside, 'Tab never lands inside the minimized Terminal').toEqual([])
            await open('Terminal')
            await expect(term).not.toHaveClass(/win--min/)
            await expect(term, 'a restored Terminal is not inert').not.toHaveAttribute('inert')
            await expect(input, 'the input has focus again after the restore').toBeFocused()
            await input.pressSequentially('echo restored')
            await input.press('Enter')
            await expect(output.locator('.term__line--out').filter({ hasText: /^restored$/ })).toHaveCount(1)
          })

          // ---------------------------------------------------------------- Contact
          await test.step('Contact', async () => {
            const log: Record<string, unknown> = {}
            seen.contact = log
            await open('Contact')
            const contact = windowNamed(page, 'Contact')
            await expect(contact).toBeVisible({ timeout: UI })
            await settleLayout(page, vp.mode)

            const name = contact.getByRole('textbox', { name: /Your name/ })
            const email = contact.getByRole('textbox', { name: /^Email/ })
            const message = contact.getByRole('textbox', { name: /Message/ })
            await name.fill('Test Person')
            await email.fill('test@example.com')
            await message.fill('Hello from an automated test. Nothing is sent.')
            await expect(name).toHaveValue('Test Person')
            await expect(email).toHaveValue('test@example.com')
            await expect(message).toHaveValue('Hello from an automated test. Nothing is sent.')
            await expect(contact.locator('.contact__count'), 'the character counter follows the message').toHaveText('46/2000')

            const send = contact.getByRole('button', { name: 'Send Message' })
            const copy = contact.getByRole('button', { name: 'Copy email address' })
            const mail = contact.getByRole('link', { name: 'p.vinayk555@outlook.com' })
            const github = contact.getByRole('link', { name: 'GitHub' })
            const linkedin = contact.getByRole('link', { name: 'LinkedIn' })
            for (const [label, control] of [['Send Message', send], ['copy button', copy], ['email link', mail], ['GitHub link', github], ['LinkedIn link', linkedin]] as const) {
              await control.scrollIntoViewIfNeeded()
              await expect(control, `${label} is visible`).toBeVisible()
              await expect(control, `${label} is enabled`).toBeEnabled()
            }
            await expect(send, 'Send Message can be submitted (it is not pressed here)').toBeEnabled()
            await expect(mail).toHaveAttribute('href', 'mailto:p.vinayk555@outlook.com')
            await expect(github).toHaveAttribute('href', /^https:\/\/github\.com\//)
            await expect(linkedin).toHaveAttribute('href', /^https:\/\/www\.linkedin\.com\//)
            await send.focus()
            await expect(send, 'Send Message can take keyboard focus').toBeFocused()

            // text: touch fields are at least 16 px (no iOS focus zoom); the counter is readable (WCAG AA, 4.5:1) on its real background
            const text = await contact.evaluate((win) => {
              const lum = (rgb: number[]) => {
                const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
                return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])
              }
              const parse = (css: string) => css.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1]
              /** The first opaque background up the tree: what the text is really drawn on. */
              const backdrop = (el: Element) => {
                for (let e: Element | null = el; e; e = e.parentElement) {
                  const c = parse(getComputedStyle(e).backgroundColor)
                  if ((c[3] ?? 1) > 0.99) return c.slice(0, 3)
                }
                return [255, 255, 255]
              }
              const contrast = (el: Element) => {
                const a = lum(parse(getComputedStyle(el).color).slice(0, 3))
                const b = lum(backdrop(el))
                return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100
              }
              const px = (sel: string) => parseFloat(getComputedStyle(win.querySelector(sel) as Element).fontSize)
              const counter = win.querySelector('.contact__count') as Element
              return {
                name: px('input[name=name]'),
                email: px('input[name=email]'),
                company: px('input[name=company]'),
                message: px('textarea'),
                counterPx: parseFloat(getComputedStyle(counter).fontSize),
                counterContrast: contrast(counter),
                noteContrast: contrast(win.querySelector('.contact__note') as Element),
              }
            })
            log.text = text
            expect.soft(text.counterContrast, `the character counter has at least 4.5:1 contrast (${JSON.stringify(text)})`).toBeGreaterThanOrEqual(4.5)
            expect.soft(text.noteContrast, 'the "required" note has at least 4.5:1 contrast').toBeGreaterThanOrEqual(4.5)
            if (vp.touch) {
              for (const field of ['name', 'email', 'company', 'message'] as const) expect.soft(text[field], `the ${field} field is at least 16 px on touch`).toBeGreaterThanOrEqual(16)
            }

            // sizes in CSS px (layout size, before any scaling): 24 everywhere, 44 on touch
            const sizes = await contact.evaluate((win) => {
              const size = (el: Element | null) => (el instanceof HTMLElement ? { w: el.offsetWidth, h: el.offsetHeight } : null)
              const q = (s: string) => win.querySelector(s)
              return {
                send: size(q('.contact__send')),
                copy: size(q('.contact__copy')),
                github: size(q('.contact__social a[aria-label="GitHub"]')),
                linkedin: size(q('.contact__social a[aria-label="LinkedIn"]')),
              }
            })
            log.sizes = sizes
            const minSide = vp.touch ? 44 : 24
            for (const [label, s] of Object.entries(sizes)) {
              expect.soft(s && Math.min(s.w, s.h), `${label} is at least ${minSide}x${minSide} CSS px ${JSON.stringify(s)}`).toBeGreaterThanOrEqual(minSide)
            }

            // fits: no sideways overflow in the window, the form or the page, and every field is inside the window
            const fit = await contact.evaluate((win) => {
              const body = win.querySelector('.win__body') as HTMLElement
              const form = win.querySelector('form.contact') as HTMLElement
              const wr = win.getBoundingClientRect()
              const outsideWindow = [...win.querySelectorAll('input:not(.contact__hp), textarea, button, a')]
                .map((el) => ({ el, r: el.getBoundingClientRect() }))
                .filter(({ r }) => r.width > 0 && (r.left < wr.left - 1 || r.right > wr.right + 1))
                .map(({ el }) => el.getAttribute('aria-label') || el.getAttribute('name') || el.tagName)
              return { bodyOverflow: body.scrollWidth - body.clientWidth, formOverflow: form.scrollWidth - form.clientWidth, outsideWindow, docOverflow: document.documentElement.scrollWidth - window.innerWidth }
            })
            log.fit = fit
            expect.soft(fit.bodyOverflow, 'the Contact window does not scroll sideways').toBeLessThanOrEqual(1)
            expect.soft(fit.formOverflow, 'the form does not overflow').toBeLessThanOrEqual(1)
            expect.soft(fit.docOverflow, 'the page does not scroll sideways').toBeLessThanOrEqual(1)
            expect.soft(fit.outsideWindow, 'every field and control is inside the window').toEqual([])

            // nothing was sent: no status message, no navigation, no request left the app
            await expect(contact.getByRole('status'), 'no status message: the form was not submitted').toHaveCount(0)
            expect(page.url(), 'the page did not navigate').toBe(startUrl)
            await testInfo.attach(`apps-${vp.name}-contact.png`, { body: await page.screenshot(), contentType: 'image/png' })
          })

          // ---------------------------------------------------------------- Resume toolbar
          await test.step('Resume toolbar', async () => {
            const log: Record<string, unknown> = {}
            seen.resume = log
            await open('Resume')
            const resume = windowNamed(page, 'Resume.pdf')
            await expect(resume).toBeVisible({ timeout: UI })
            await settleLayout(page, vp.mode)
            await expect(resume.getByRole('link', { name: 'Open in new tab' })).toBeVisible()
            await expect(resume.getByRole('link', { name: 'Download' })).toBeVisible()

            const bar = await resume.evaluate((win) => {
              const box = (el: Element) => {
                const r = el.getBoundingClientRect()
                return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }
              }
              /** How many lines of text an element's TEXT takes (distinct line tops of its text nodes; an icon beside the text does not count). */
              const textLines = (el: Element) => {
                const tops = new Set<number>()
                const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
                for (let n = walker.nextNode(); n; n = walker.nextNode()) {
                  if (!n.textContent?.trim()) continue
                  const range = document.createRange()
                  range.selectNodeContents(n)
                  for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top))
                }
                return tops.size
              }
              const toolbar = win.querySelector('.resume__bar') as HTMLElement
              const name = win.querySelector('.resume__name') as HTMLElement
              const buttons = [...win.querySelectorAll('.resume__btn')] as HTMLElement[]
              return {
                toolbarOverflow: toolbar.scrollWidth - toolbar.clientWidth,
                docOverflow: document.documentElement.scrollWidth - window.innerWidth,
                name: { ...box(name), truncated: name.scrollWidth > name.clientWidth + 1, ellipsis: getComputedStyle(name).textOverflow === 'ellipsis', lines: textLines(name), title: name.getAttribute('title') },
                buttons: buttons.map((b) => ({ label: b.textContent?.trim(), ...box(b), lines: textLines(b), css: { w: b.offsetWidth, h: b.offsetHeight } })),
                barRight: box(toolbar).right,
              }
            })
            log.toolbar = bar
            for (const b of bar.buttons) expect.soft(b.lines, `"${b.label}" stays on one line`).toBe(1)
            expect.soft(bar.name.lines, 'the file name stays on one line').toBe(1)
            expect.soft(bar.name.ellipsis, 'a file name that does not fit is cut with an ellipsis').toBe(true)
            expect.soft(bar.name.title, 'the full file name is available as the title').toMatch(/\.pdf$/)
            // nothing overlaps: the name ends before the first button, the buttons do not overlap each other, the last one ends inside the toolbar
            expect.soft(bar.name.right, 'the file name ends before the buttons').toBeLessThanOrEqual(bar.buttons[0].left + 0.5)
            expect.soft(bar.buttons[0].right, 'the buttons do not overlap').toBeLessThanOrEqual(bar.buttons[1].left + 0.5)
            expect.soft(bar.buttons[1].right, 'the buttons end inside the toolbar').toBeLessThanOrEqual(bar.barRight + 0.5)
            expect.soft(bar.toolbarOverflow, 'the toolbar does not scroll sideways').toBeLessThanOrEqual(1)
            expect.soft(bar.docOverflow, 'the page does not scroll sideways').toBeLessThanOrEqual(1)
            for (const b of bar.buttons) expect.soft(b.css.h, `"${b.label}" is at least ${vp.touch ? 44 : 24} CSS px high ${JSON.stringify(b.css)}`).toBeGreaterThanOrEqual(vp.touch ? 44 : 24)
            await testInfo.attach(`apps-${vp.name}-resume.png`, { body: await page.screenshot(), contentType: 'image/png' })
          })

          // ---------------------------------------------------------------- the whole run
          seen.requestsOutsideTheApp = outside
          expect.soft(outside, 'no request left the app (nothing was sent anywhere)').toEqual([])
          const counted = issues.filter((i) => !isPdfViewerHandoff(i))
          expect.soft(counted, describeIssues(counted)).toEqual([])
        } finally {
          await attachObservations(testInfo, `apps-${vp.name}`, seen)
        }
      })
    })
  }
}
