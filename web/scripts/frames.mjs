// Takes screenshots of each stage of the opening, for review:  node scripts/frames.mjs   (from web/)
// It starts its own dev server, so nothing else needs to be running. Output: web/shots/*.png
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, rm } from 'node:fs/promises'

const OUT = new URL('../shots/', import.meta.url).pathname
await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })

const server = await createServer({ server: { port: 5199, strictPort: true } })
await server.listen()
const url = 'http://localhost:5199/'

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** shots taken as fast as they can be, for `ms`, named by the time they were taken */
async function burst(page, prefix, ms, every = 0) {
  const t0 = Date.now()
  let i = 0
  while (Date.now() - t0 < ms) {
    const t = Date.now() - t0
    await page.screenshot({ path: `${OUT}${prefix}-${String(i++).padStart(2, '0')}-${String(t).padStart(5, '0')}ms.png` })
    if (every) await sleep(every)
  }
}

/** the takeover is over (it can be slow when drawn in software): the canvas is gone and the colours have finished changing */
async function settled(page) {
  await page.waitForSelector('.hero__img--venom', { state: 'detached', timeout: 90_000 }).catch(() => {})
  await sleep(1800)
}

async function run(name, viewport) {
  const page = await browser.newPage({ viewport })
  page.on('pageerror', (e) => console.log(`[${name}] page error:`, e.message))
  await page.goto(url)
  if (viewport.width < 900) await burst(page, `${name}-0-hello`, 4200, 400) // a phone starts on the hello (the desktop first loads the 3D room)
  console.log(`[${name}] waiting for the title (the 3D room can take a while)...`)
  await page.waitForSelector('.title__start', { timeout: 120_000 })
  await sleep(1500)
  await page.screenshot({ path: `${OUT}${name}-1-title.png` })

  // Enter: Pulipyata slides out, the portrait slides in, the name flies to the cover
  await page.keyboard.press('Enter')
  await burst(page, `${name}-2-slide`, 2600)
  await sleep(800)
  await page.screenshot({ path: `${OUT}${name}-3-cover-white.png` })

  // the theme switch: the venom takeover, then the black cover
  await page.click('.bar__theme', { timeout: 120_000 })
  await burst(page, `${name}-4-venom`, 7500, 250)
  await settled(page)
  await page.screenshot({ path: `${OUT}${name}-5-cover-black.png` })
  // what the smoke backdrop is doing, for diagnosis: its box, its opacity, whether it has a WebGL context, and the page's own glass taken away
  const info = await page.evaluate(() => {
    const c = document.querySelector('.site-smoke')
    const w = document.querySelector('.site-wall')
    const s = document.querySelector('.site')
    if (!c) return { smoke: 'missing' }
    const r = c.getBoundingClientRect()
    const cs = getComputedStyle(c)
    const ss = getComputedStyle(s)
    const gl = c.getContext('webgl')
    return { box: [r.width, r.height], canvasPx: [c.width, c.height], opacity: cs.opacity, bg: cs.backgroundColor, wallMode: w?.dataset.mode, siteBg: ss.backgroundColor, siteBackdrop: ss.backdropFilter, glLost: gl ? gl.isContextLost() : 'no context' }
  })
  console.log(`[${name}] smoke:`, JSON.stringify(info))
  const tag = await page.addStyleTag({ content: '.site{background:transparent !important;backdrop-filter:none !important}' })
  await sleep(500)
  await page.screenshot({ path: `${OUT}${name}-5b-black-without-the-glass.png` })
  await tag.evaluate((e) => e.remove())

  // and back
  await page.click('.bar__theme', { timeout: 120_000 })
  await burst(page, `${name}-6-venom-back`, 7500, 250)
  await settled(page)
  await page.screenshot({ path: `${OUT}${name}-7-cover-white-again.png` })
  await page.close()
}

try {
  await run('desktop', { width: 1440, height: 900 })
  await run('phone', { width: 390, height: 844 })
} finally {
  await browser.close()
  await server.close()
}
console.log(`done: ${OUT}`)
