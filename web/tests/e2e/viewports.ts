// The viewport matrix for the responsive tests (data only).
//
// Minimum supported width is 390 px (iPhone 12 class). Narrower screens are NOT targets and are not tested.
//   PRIMARY       the 10 baseline viewports. Each has a size the window is changed to later in the test
//                 (an orientation change for phones and tablets, a smaller window for laptops and desktops).
//   BOUNDARY      widths probed around the layout breakpoints: 700 / 701, 768 / 820 (iPad portrait), 899 / 900 (the embedded-laptop
//                 threshold, EMBED_MIN_WIDTH in src/scene/screenFit.ts).
//   SUPPLEMENTARY landscape phones and tablets; a separate group, only run when RESPONSIVE_LANDSCAPE is set, so it never delays the baseline.
//
// `mode` is the interface the app is expected to use at that size:
//   'full'      the full-screen page (.full-ui): every width below 900 px, and windows too short for the laptop's screen to be readable
//               (EMBED_MIN_SCALE in screenFit.ts: about 515 px tall or less)
//   'embedded'  the page on the 3D laptop's screen (.laptop-ui): 900 px and wider (and tall enough)

export type Mode = 'full' | 'embedded'

export type Viewport = {
  name: string
  width: number
  height: number
  mode: Mode
  /** A touch device: touch events, a mobile viewport, a device scale factor; the laptop and desktop use a mouse. */
  touch: boolean
  then: { label: string; width: number; height: number; mode: Mode }
}

/** Every touch viewport uses the same pixel ratio (decision D3 in Report #15): the app caps its own ratio anyway. */
export const TOUCH_DEVICE_SCALE_FACTOR = 2

/** The smallest width the portfolio supports. */
export const MIN_WIDTH = 390

export const MATRIX: Viewport[] = [
  { name: 'phone-390', width: 390, height: 844, mode: 'full', touch: true, then: { label: 'landscape', width: 844, height: 390, mode: 'full' } },
  { name: 'phone-430', width: 430, height: 932, mode: 'full', touch: true, then: { label: 'landscape', width: 932, height: 430, mode: 'full' } },
  { name: 'tablet-768', width: 768, height: 1024, mode: 'full', touch: true, then: { label: 'landscape', width: 1024, height: 768, mode: 'embedded' } },
  { name: 'tablet-820', width: 820, height: 1180, mode: 'full', touch: true, then: { label: 'landscape', width: 1180, height: 820, mode: 'embedded' } },
  { name: 'tablet-1024', width: 1024, height: 768, mode: 'embedded', touch: true, then: { label: 'portrait', width: 768, height: 1024, mode: 'full' } },
  { name: 'laptop-1280', width: 1280, height: 720, mode: 'embedded', touch: false, then: { label: 'narrow window', width: 800, height: 600, mode: 'full' } },
  { name: 'laptop-1366', width: 1366, height: 768, mode: 'embedded', touch: false, then: { label: 'narrow window', width: 800, height: 600, mode: 'full' } },
  { name: 'laptop-1440', width: 1440, height: 900, mode: 'embedded', touch: false, then: { label: 'smaller window', width: 1280, height: 720, mode: 'embedded' } },
  { name: 'desktop-1600', width: 1600, height: 900, mode: 'embedded', touch: false, then: { label: 'smaller window', width: 1280, height: 720, mode: 'embedded' } },
  { name: 'desktop-1920', width: 1920, height: 1080, mode: 'embedded', touch: false, then: { label: 'smaller window', width: 1280, height: 720, mode: 'embedded' } },
]

/** Breakpoint probes: one boot, then the window is resized through these widths in order. 900 is the first embedded width. */
export const BOUNDARY_WIDTHS = [700, 701, 768, 820, 899, 900]
export const BOUNDARY_HEIGHT = 1024
export const BOUNDARY_MODE = (width: number): Mode => (width >= 900 ? 'embedded' : 'full')

/**
 * Height probes at a width that is wide enough for the laptop's screen: a window too short for it falls back to the full-screen page
 * (EMBED_MIN_HEIGHT = 518 in screenFit.ts, repeated as max-height: 517px in desktop.css). 518 is the last embedded height, 517 the first full-screen one.
 */
export const HEIGHT_PROBES = { width: 1024, heights: [600, 518, 517, 480], embedFrom: 518 }

/** Landscape phones and tablets (supplementary; set RESPONSIVE_LANDSCAPE=1). */
export const LANDSCAPE: Viewport[] = [
  { name: 'phone-390-landscape', width: 844, height: 390, mode: 'full', touch: true, then: { label: 'portrait', width: 390, height: 844, mode: 'full' } },
  { name: 'phone-430-landscape', width: 932, height: 430, mode: 'full', touch: true, then: { label: 'portrait', width: 430, height: 932, mode: 'full' } },
  { name: 'tablet-820-landscape', width: 1180, height: 820, mode: 'embedded', touch: true, then: { label: 'portrait', width: 820, height: 1180, mode: 'full' } },
]
