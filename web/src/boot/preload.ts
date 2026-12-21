import { about } from '../config/about'
import { portraits } from '../site/portraits'

/** The images the cover shows, so they are there when the title gives way to it. */
export function iconUrls(): string[] {
  return [portraits.blackWalking.src, about.origin.image]
}

/** Fetch images into the browser cache. Rejects if any of them failed, after trying all of them. */
export async function preloadImages(urls: string[]): Promise<void> {
  const results = await Promise.allSettled(
    urls.map(
      (url) =>
        new Promise<void>((resolve, reject) => {
          const img = new Image()
          img.onload = () => resolve()
          img.onerror = () => reject(new Error(`could not load ${url}`))
          img.src = url
        }),
    ),
  )
  const failed = results.filter((r) => r.status === 'rejected')
  if (failed.length) throw new Error(`${failed.length} icon(s) failed to load`)
}
