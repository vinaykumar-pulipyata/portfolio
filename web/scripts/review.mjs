// Screenshots of the whole portfolio, in order, for review:   node scripts/review.mjs [desktop|phone]   (from web/; both when no argument is given)
// It starts its own dev server (port 5199), so nothing else needs to be running. Output: web/shots/review/*.png (numbered in the order they were taken),
// and any page error, shader warning or console error is printed as it happens and collected in web/shots/review/log.txt.
// The bursts (the hello, the zoom, the slide to the cover, the changes of theme) are not taken by asking for a screenshot again and again (software WebGL
// makes each one take 100 to 300 ms): the browser's screencast hands over every frame as it is painted, and one image is written for each EVERY_MS (50 by
// default) of the burst, the frame that was on screen at that moment. Their names are the time in the burst: ...-zoom-00350ms.jpg.
// Software WebGL is slow, so by default the 3D room is left out (the address gets ?noscene: the page is the same, full window, without the room being
// built behind it). SCENE=1 includes the room (then it can take many minutes, and the page stalls while it is built). HEADED=1 shows the browser.
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'

const OUT = new URL('../shots/review/', import.meta.url).pathname
const only = process.argv[2]
const EVERY_MS = Number(process.env.EVERY_MS) || 50
if (!only) await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })

const server = await createServer({ server: { port: 5199, strictPort: true } })
await server.listen()
const url = process.env.SCENE ? 'http://localhost:5199/' : 'http://localhost:5199/?noscene'
const browser = await chromium.launch({ headless: !process.env.HEADED, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = []
const say = (line) => {
  console.log(line)
  log.push(line)
}
const finish = async () => {
  await writeFile(`${OUT}log.txt`, log.join('\n') + '\n').catch(() => {})
  await browser.close().catch(() => {})
  await server.close().catch(() => {})
}
process.on('SIGINT', async () => {
  say('interrupted (Ctrl+C): what was captured so far is in ' + OUT)
  await finish()
  process.exit(130)
})

async function run(name, viewport) {
  // this run's own earlier files go (the other viewport's stay), so that the folder never mixes two runs
  for (const f of await readdir(OUT)) if (f.startsWith(`${name}-`)) await rm(`${OUT}${f}`)
  const page = await browser.newPage({ viewport, hasTouch: viewport.width < 900 })
  page.on('pageerror', (e) => say(`[${name}] PAGE ERROR: ${e.message}`))
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && say(`[${name}] console ${m.type()}: ${m.text().slice(0, 300)}`))
  let n = 0
  // every stretch of 80 ms or more in which the page could not respond (a freeze: what a heavy build does to a zoom), with when it began
  await page.addInitScript(() => {
    window.__long = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__long.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) })
    }).observe({ type: 'longtask', buffered: true })
  })
  /** one screenshot; a page that is busy (drawing in software, or building something big) may refuse one, so it is asked a few times */
  const shot = async (label) => {
    const path = `${OUT}${name}-${String(n++).padStart(2, '0')}-${label}.png`
    for (let i = 0; i < 3; i++) {
      try {
        await page.screenshot({ path, timeout: 60_000 })
        return
      } catch (e) {
        if (i === 2) say(`[${name}] no screenshot for ${label}: ${String(e.message).split('\n')[0]}`)
        await sleep(600)
      }
    }
  }
  /** the burst: every frame the browser paints for `ms`, written as one image for each EVERY_MS: the frame that was on screen at that moment */
  const burst = async (label, ms) => {
    const index = n++
    const cdp = await page.context().newCDPSession(page)
    const frames = []
    cdp.on('Page.screencastFrame', (f) => {
      frames.push({ at: f.metadata.timestamp * 1000, data: f.data })
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
    })
    const t0 = Date.now()
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 })
    // (a page that is still paints nothing, so the browser sends nothing: if no frame has come after a moment, the picture on screen is the first frame)
    await sleep(Math.min(250, ms))
    if (!frames.length) {
      const first = (await page.screenshot({ type: 'jpeg', quality: 80, timeout: 60_000 })).toString('base64')
      frames.push({ at: t0, data: first })
    }
    await sleep(Math.max(0, ms - (Date.now() - t0)))
    await cdp.send('Page.stopScreencast').catch(() => {})
    await cdp.detach().catch(() => {})
    frames.sort((a, b) => a.at - b.at)
    let written = 0
    for (let k = 0; k * EVERY_MS <= ms; k++) {
      const target = t0 + k * EVERY_MS
      let pick = frames[0]
      for (const f of frames) if (f.at <= target) pick = f
      await writeFile(`${OUT}${name}-${String(index).padStart(2, '0')}-${label}-${String(k * EVERY_MS).padStart(5, '0')}ms.jpg`, Buffer.from(pick.data, 'base64'))
      written++
    }
    say(`[${name}] ${label}: ${frames.length} frames painted in ${ms} ms, ${written} written (one every ${EVERY_MS} ms)`)
  }
  /** a step that fails is reported, and the rest still runs */
  const step = async (what, fn) => {
    try {
      await fn()
    } catch (e) {
      say(`[${name}] STEP FAILED (${what}): ${String(e.message).split('\n')[0]}`)
    }
  }
  const scrollTo = (top) => page.evaluate((t) => document.querySelector('.site')?.scrollTo(0, t), top)
  const scrollToId = (id) => page.evaluate((i) => document.querySelector(`#${i}`)?.scrollIntoView({ block: 'start' }), id)
  const heroHeight = () => page.evaluate(() => document.querySelector('#top')?.offsetHeight || 800)
  const venomOver = async () => {
    await page.waitForSelector('.hero__img--venom', { state: 'detached', timeout: 120_000 }).catch(() => {})
    await sleep(1800)
  }

  // 1. hello: the very first things painted, then the strokes being written
  await step('hello', async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.hello', { timeout: 60_000 })
    await burst('hello', 5200)
  })
  // 2. the zoom into the name, the hold, and the slide to the cover (nothing is pressed)
  await step('zoom', async () => {
    // the zoom into the o: as many frames as can be taken, from the moment it begins
    await page.waitForSelector('.hello--leaving', { timeout: 60_000 })
    await burst('zoom', 2000)
  })
  await step('title', async () => {
    await page.waitForSelector('.title', { timeout: 60_000 })
    await burst('title-and-slide', 6000)
  })
  await step('cover', async () => {
    await page.waitForSelector('.hero__name', { state: 'visible', timeout: 60_000 })
    await page.waitForSelector('.title', { state: 'detached', timeout: 60_000 })
    await sleep(1500)
    await shot('cover-day')
  })

  // 3. the scroll: the cover's portrait shrinking behind the name, the small figure arriving, then each section
  await step('scroll the cover', async () => {
    const h = await heroHeight()
    for (const k of [0.1, 0.2, 0.3, 0.4, 0.5, 0.65, 0.85]) {
      await scrollTo(h * k)
      await sleep(700)
      await shot(`scroll-cover-${Math.round(k * 100)}pct`)
    }
  })
  for (const id of ['world', 'journey', 'craft', 'work', 'statement', 'contact']) {
    await step(`section ${id}`, async () => {
      await scrollToId(id)
      await sleep(1100)
      await shot(`day-section-${id}`)
    })
  }
  await step('the game', async () => {
    await scrollTo(1e6) // the very bottom
    await sleep(1800) // (the footer reveals itself as it arrives; give it time, so that the page has stopped changing height)
    const where = () =>
      page.evaluate(() => {
        const s = document.querySelector('.site')
        const row = document.querySelector('.foot__row')?.getBoundingClientRect()
        return { scrollTop: Math.round(s.scrollTop), scrollHeight: s.scrollHeight, clientHeight: s.clientHeight, footRowBottom: row ? Math.round(row.bottom) : null }
      })
    say(`[${name}] footer before the click: ${JSON.stringify(await where())}`)
    await shot('day-footer-before-play')
    await page.click('.dino canvas', { timeout: 10_000 })
    await sleep(2500)
    say(`[${name}] footer after the click:  ${JSON.stringify(await where())}`)
    await shot('day-footer-playing')
  })

  // 4. the theme switch, to night: the venom takeover on the cover, the sky turning as a time-lapse, the small figure's own takeover
  await step('to night', async () => {
    await scrollTo(0)
    await sleep(1200)
    await page.click('.bar__theme', { timeout: 120_000 })
    await burst('to-night', 7000)
    await venomOver()
    await shot('night-cover')
  })
  await step('night scroll', async () => {
    const h = await heroHeight()
    await scrollTo(h * 0.9)
    await sleep(900)
    await shot('night-scroll-figure')
    for (const id of ['journey', 'work', 'statement', 'contact']) {
      await scrollToId(id)
      await sleep(1000)
      await shot(`night-section-${id}`)
    }
  })

  // 5. back to day, with the figure on screen (so that its takeover plays too)
  await step('to day', async () => {
    const h = await heroHeight()
    await scrollTo(h * 0.9)
    await sleep(900)
    await page.click('.bar__theme', { timeout: 120_000 })
    await burst('to-day', 7000)
    await venomOver()
    await scrollTo(0)
    await sleep(1200)
    await shot('day-again-cover')
  })
  await step('long tasks', async () => {
    const long = await page.evaluate(() => window.__long)
    const worst = [...long].sort((a, b) => b.ms - a.ms).slice(0, 8)
    say(`[${name}] long tasks (80 ms or more): ${long.length} in all, the longest ${worst.map((t) => `${t.ms} ms at ${(t.at / 1000).toFixed(1)} s`).join('; ') || 'none'}`)
  })
  await page.close().catch(() => {})
}

const wanted = (k) => !only || only === k
try {
  if (wanted('desktop')) await run('desktop', { width: 1440, height: 900 })
  if (wanted('phone')) await run('phone', { width: 390, height: 844 })
} finally {
  await finish()
}
console.log(`done: ${OUT}`)
