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
