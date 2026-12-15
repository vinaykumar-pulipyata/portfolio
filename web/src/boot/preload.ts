import { about } from '../config/about'
import { apps, SETTINGS_ICON } from '../desktop/apps'

/** Every small image the desktop shows right away, so the dock and About page never pop in. */
export function iconUrls(): string[] {
  const urls = new Set<string>([SETTINGS_ICON])
  apps.forEach((a) => urls.add(a.icon))
  about.experience.forEach((e) => e.logo && urls.add(e.logo))
  return [...urls]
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
