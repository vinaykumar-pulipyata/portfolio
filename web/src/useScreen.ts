import { useEffect, useMemo, useState } from 'react'
import { canEmbed, screenRect } from './scene/screenFit'

/** The window's size, kept up to date. */
export function useWindowSize() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return size
}

/** Whether the portfolio goes inside the laptop's screen (a big enough window) or full screen (a phone, or a window too short to read the screen in). */
export function useEmbedded() {
  const { w, h } = useWindowSize()
  return canEmbed(w, h)
}

/** The laptop screen's rectangle in the window, in pixels (null when the portfolio is full screen). */
export function useScreenRect(embedded: boolean) {
  const { w, h } = useWindowSize()
  return useMemo(() => (embedded ? screenRect(w, h) : null), [embedded, w, h])
}
