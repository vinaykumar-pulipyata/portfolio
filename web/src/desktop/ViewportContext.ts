import { createContext, useContext } from 'react'

/**
 * The size the portfolio is laid out in, and how much it is scaled on screen. Full screen it is the window's own size
 * at scale 1; inside the laptop's screen it is a fixed design size, scaled down to fit.
 */
export interface Viewport {
  w: number
  h: number
  scale: number
}

export const ViewportContext = createContext<Viewport | null>(null)

/** The portfolio's own viewport (falls back to the browser window). */
export const useViewport = (): Viewport => useContext(ViewportContext) ?? { w: window.innerWidth, h: window.innerHeight, scale: 1 }

/**
 * Whether the portfolio is drawn on the 3D laptop's screen (the context is provided only there) rather than full screen.
 * Full screen (a phone, a tablet, or a page that never had the 3D room) skips the decorative 3D wallpaper: it costs downloads, main-thread
 * time and battery on exactly the devices that can least afford them, and the desktop's own black shows instead.
 */
export const useOnLaptopScreen = (): boolean => useContext(ViewportContext) !== null
