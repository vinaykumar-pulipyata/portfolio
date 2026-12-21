// Frames of the "VKP" intro (spin, then zap to the corner):  node scripts/intro.mjs  (from web/). Output: web/shots/intro/*.jpg, named by ms since the page opened.
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, rm, writeFile } from 'node:fs/promises'

const OUT = new URL('../shots/intro/', import.meta.url).pathname
await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })
const server = await createServer({ server: { port: 5199, strictPort: true, host: '127.0.0.1' } })
await server.listen()
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.log('page error:', e.message))
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  const t0 = Date.now()
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ t: Date.now() - t0, data: f.data })
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
  await page.goto('http://127.0.0.1:5199/?noscene')
  await page.waitForSelector('.title__start', { timeout: 60_000 }).catch(() => console.log('no .title__start'))
  await page.waitForTimeout(6000)
  await cdp.send('Page.stopScreencast').catch(() => {})
  let last = -100
  const log = []
  for (const f of frames) {
    if (f.t - last < 60) continue
    last = f.t
    const name = `${String(f.t).padStart(5, '0')}ms.jpg`
    await writeFile(OUT + name, Buffer.from(f.data, 'base64'))
    log.push(name)
  }
  console.log(`${log.length} frames -> ${OUT}`)
} finally {
  await browser.close()
  await server.close()
}
