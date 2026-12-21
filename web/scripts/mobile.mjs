// Screenshots of the whole portfolio at a phone's (or a tablet's) size, for review:
//   node scripts/mobile.mjs [phone|small|tablet]      (from web/; phone = 390x844 by default)
//   THEME=black node scripts/mobile.mjs               (the black theme as well: the pass is made again after the theme is switched)
// It starts its own dev server (127.0.0.1:5199), so nothing else needs to be running. The 3D room is left out (?noscene), as in review.mjs.
// Output: web/shots/mobile-<size>/
//   hello-<ms>.jpg   the opening (the hello, the plane's flight, "VKP", the name), a frame about every 150 ms, named by the time since the page opened
//   page-NN-<scrollTop>.png   the website, one screen at a time, from the top to the end (a pause after each scroll for the reveals and the form to play)
//   log.txt          page errors and console errors, with the size of the page and where the contact form and figure are
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, rm, writeFile } from 'node:fs/promises'

const SIZES = { phone: { width: 390, height: 844 }, small: { width: 360, height: 640 }, tablet: { width: 768, height: 1024 } }
const name = process.argv[2] in SIZES ? process.argv[2] : 'phone'
const viewport = SIZES[name]
const OUT = new URL(`../shots/mobile-${name}/`, import.meta.url).pathname
await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })

const server = await createServer({ server: { port: 5199, strictPort: true, host: '127.0.0.1' } })
await server.listen()
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = []
const note = (s) => {
  log.push(s)
  console.log(s)
}

try {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  page.on('pageerror', (e) => note(`page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && note(`console error: ${m.text()}`))

  // the opening, as the browser's screencast hands it over
  const cdp = await context.newCDPSession(page)
  const frames = []
  const t0 = Date.now()
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ t: Date.now() - t0, data: f.data })
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
  await page.goto('http://127.0.0.1:5199/?noscene')
  await page.waitForSelector('.site .bar__mark', { timeout: 120_000 }).catch(() => note('the website did not appear'))
  await sleep(2500)
  await cdp.send('Page.stopScreencast').catch(() => {})
  let last = -1000
  let kept = 0
  for (const f of frames) {
    if (f.t - last < 150) continue
    last = f.t
    await writeFile(`${OUT}hello-${String(f.t).padStart(6, '0')}.jpg`, Buffer.from(f.data, 'base64'))
    kept++
  }
  note(`${kept} frames of the opening`)

  // the website, a screen at a time
  async function pass(tag) {
    const info = await page.evaluate(() => {
      const s = document.querySelector('.site')
      return { scrollHeight: s.scrollHeight, clientHeight: s.clientHeight, clientWidth: s.clientWidth, scrollWidth: s.scrollWidth }
    })
    note(`[${tag}] site: ${JSON.stringify(info)}${info.scrollWidth > info.clientWidth ? '  <-- it scrolls sideways' : ''}`)
    let i = 0
    for (let y = 0; ; y += Math.round(info.clientHeight * 0.8)) {
      await page.evaluate((top) => document.querySelector('.site').scrollTo({ top, behavior: 'instant' }), y)
      await sleep(1600) // the reveals, the form's opening and Lenis settle
      const at = await page.evaluate(() => Math.round(document.querySelector('.site').scrollTop))
      await page.screenshot({ path: `${OUT}page-${tag}-${String(i++).padStart(2, '0')}-${String(at).padStart(5, '0')}.png` })
      if (at + info.clientHeight >= info.scrollHeight - 2 || i > 60) break
    }
    // where the contact form and the figure are, and whether the figure is on screen at all
    const c = await page.evaluate(() => {
      const r = (sel) => {
        const e = document.querySelector(sel)
        if (!e) return null
        const b = e.getBoundingClientRect()
        return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), display: getComputedStyle(e).display, opacity: getComputedStyle(e).opacity }
      }
      return { form: r('.contact__form'), figure: r('.contact__fig'), hero: r('.hero__fig') }
    })
    note(`[${tag}] ${JSON.stringify(c)}`)
  }
  await pass('white')

  if (process.env.THEME === 'black') {
    await page.evaluate(() => document.querySelector('.site').scrollTo({ top: 0, behavior: 'instant' }))
    await page.click('.bar__theme')
    await sleep(9000) // the takeover
    await pass('black')
  }
} finally {
  await writeFile(`${OUT}log.txt`, log.join('\n') + '\n')
  await browser.close()
  await server.close()
}
console.log(`done: ${OUT}`)
