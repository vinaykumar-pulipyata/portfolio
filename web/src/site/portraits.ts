// The portraits: the AI-generated illustrations of the owner (the originals are in design references/; these are the web versions in
// public/portraits/, WebP at the original pixel size, with a 480-wide one for small uses). Captions say only what the picture shows.
export interface Portrait {
  id: string
  /** Full-size WebP, and the same at 480 wide. */
  src: string
  sm?: string
  w: number
  h: number
  alt: string
  caption: string
  /** The backdrop: a grey concrete wall (light outfit or dark), or plain black. */
  ground: 'concrete' | 'black'
}

const P = '/portraits/'
const full = (id: string, w: number, h: number, alt: string, caption: string, ground: Portrait['ground'] = 'concrete'): Portrait => ({
  id,
  src: `${P}${id}.webp`,
  sm: `${P}${id}-sm.webp`,
  w,
  h,
  alt,
  caption,
  ground,
})

export const portraits = {
  whiteStanding: full('white-standing', 672, 1476, 'Illustrated portrait: a smiling bearded man in a white bomber jacket and cargo trousers, one hand in his pocket, on a grey concrete wall', 'In white, one hand in a pocket'),
  blackStanding: full('black-standing', 672, 1476, 'Illustrated portrait: the same man in a black bomber jacket, black cargo trousers and black trainers, one hand in his pocket, on a grey wall', 'In black, one hand in a pocket'),
  blackWalking: full('black-walking', 672, 1476, 'Illustrated portrait: the man in black, mid-stride, smiling, a white watch on his wrist', 'Mid-stride'),
  armchair: full('armchair', 864, 1152, 'Illustrated portrait: the man in black sitting back in a taupe armchair with wooden legs, smiling', 'In the armchair'),
  whitePoses: full('sheet-white-poses', 864, 1152, 'Six illustrated poses in white: walking, pointing, arms crossed, an open hand, seated in an armchair, waving', 'Six poses: walking, pointing, arms crossed, an open hand, sitting, waving'),
  whiteWalk: full('sheet-white-walk', 864, 1152, 'Six illustrated studies of the man in white walking, seen from the front, the side and the back', 'Six walks, from the front, the side and behind'),
  whiteMoments: full('sheet-white-moments', 864, 1152, 'Six illustrated moments in white: holding a coffee, checking a watch, leaning, a thumbs-up, looking at a phone, a hand on his chin', 'Coffee, the watch, a lean, a thumbs-up, the phone, a thought'),
  blackMoments: full('sheet-black-moments', 864, 1152, 'The same six moments in black: coffee, the watch, a lean, a thumbs-up, the phone, a hand on his chin', 'The same six moments, in black'),
  blackCollage: full('sheet-black-collage', 864, 1152, 'One large illustrated portrait of the man in black walking, with five smaller poses beside it', 'One close, five small'),
  noirWalk: full('sheet-noir-walk', 864, 1152, 'Six illustrated studies of the man in black walking, on a plain black background', 'Walking, on black', 'black'),
}

/** Single poses cut from the white sheets (small: shown at their own size, never enlarged). */
export const poses = [
  { id: 'crop-coffee', w: 210, h: 545, alt: 'In white, holding a paper cup of coffee', caption: 'Coffee' },
  { id: 'crop-watch', w: 210, h: 545, alt: 'In white, looking at his watch', caption: 'A glance at the watch' },
  { id: 'crop-thumbs', w: 215, h: 545, alt: 'In white, giving a thumbs-up', caption: 'Thumbs up' },
  { id: 'crop-phone', w: 215, h: 545, alt: 'In white, looking at a phone', caption: 'The phone' },
  { id: 'crop-thinking', w: 200, h: 545, alt: 'In white, a hand on his chin, thinking', caption: 'A thought' },
] as const


// ---- the two themes: the white theme shows only the portraits in the white outfit, the black theme only the ones in black ----
export type Mode = 'white' | 'black'

/** A single pose cut from a sheet: shown at its own size, never enlarged much. */
const pose = (id: string, w: number, h: number, alt: string): Portrait => ({ id, src: `${P}${id}.webp`, w, h, alt, caption: alt, ground: 'concrete' })

export interface Kit {
  hero: Portrait
  about: Portrait
  statement: Portrait
  /** The whole figure at the contact form, an open hand held out toward it (the page's end cuts it off). */
  contact: Portrait
  /** The small pointing figure beside "What I do". */
  craft: Portrait
  /** Three full-length figures. */
  triptych: Portrait[]
  /** The uneven grid below them. */
  mosaic: Portrait[]
  /** The strip of single poses. */
  moments: { id: string; w: number; h: number; alt: string }[]
  /**
   * The walk-and-sit scene. A walk is either a real cycle drawn as a strip of frames (`sprite`), or just a few frames of a stride to swap
   * (`walk`, with `arrive` as the figure where it stops). The seated figure, chair and all, is `seat`.
   */
  motion: {
    sprite?: { src: string; frames: number; w: number; h: number; /** The frame to stop on (the feet together). */ stand: number; /** How far a whole cycle carries the figure, in figure heights. */ cycle: number; alt: string }
    walk?: { p: Portrait; flip?: boolean }[]
    arrive?: Portrait
    seat: Portrait
    /** How big the seated figure is next to a walking one (their sources differ in scale). */
    seatScale: number
    /** Hide the little sparkle in the corner of the source picture (the armchair). */
    seatMask?: boolean
  }
  /** Everything the gallery shows, in order (what the lightbox steps through). */
  all: Portrait[]
}

const whiteKit: Omit<Kit, 'all'> = {
  motion: {
    // eight frames of one full stride (two steps) in profile, cut from the picture on white; each is registered on the head, so the body keeps its place as the legs swing
    sprite: { src: `${P}walk-white-strip.webp`, frames: 8, w: 250, h: 540, stand: 2, cycle: 0.86, alt: 'In white, walking' },
    seat: pose('crop-seated', 290, 430, 'In white, sitting in a taupe armchair'),
    seatScale: 0.81,
  },
  hero: portraits.whiteStanding,
  contact: pose('contact-white', 585, 1080, 'In white, jacket open, one hand held out in welcome'),
  about: portraits.whitePoses,
  statement: portraits.whiteWalk,
  craft: pose('crop-pointing', 260, 544, 'In white, pointing to the side with both hands'),
  triptych: [pose('crop-coffee', 210, 545, 'In white, holding a paper cup of coffee'), portraits.whiteStanding, pose('crop-waving', 260, 556, 'In white, waving, one leg crossed over the other')],
  mosaic: [portraits.whitePoses, pose('crop-seated', 290, 430, 'In white, sitting in a taupe armchair'), portraits.whiteMoments, pose('crop-phone', 215, 545, 'In white, looking at a phone'), pose('crop-thumbs', 215, 545, 'In white, giving a thumbs-up')],
  moments: poses.map((m) => ({ id: m.id, w: m.w, h: m.h, alt: m.alt })),
}
const blackKit: Omit<Kit, 'all'> = {
  motion: {
    walk: [{ p: pose('walk-black-a', 188, 540, 'In black, walking') }, { p: pose('walk-black-b', 220, 530, 'In black, walking, the other foot forward') }],
    arrive: pose('walk-black-c', 165, 505, 'In black, walking, a hand in his pocket'),
    seat: portraits.armchair,
    seatScale: 0.8,
    seatMask: true,
  },
  hero: portraits.blackStanding,
  contact: pose('contact-black', 585, 1080, 'In black, jacket open, one hand held out in welcome'),
  about: portraits.blackWalking,
  statement: portraits.armchair,
  craft: pose('crop-black-pointing', 240, 225, 'In black, pointing to the side with both hands'),
  triptych: [portraits.blackStanding, portraits.blackWalking, pose('crop-black-walk', 375, 1060, 'In black, walking, seen from the front')],
  mosaic: [portraits.armchair, portraits.blackCollage, portraits.noirWalk, portraits.blackMoments],
  moments: [
    { id: 'crop-black-coffee', w: 215, h: 545, alt: 'In black, holding a paper cup of coffee' },
    { id: 'crop-black-watch', w: 215, h: 545, alt: 'In black, looking at his watch' },
    { id: 'crop-black-thumbs', w: 220, h: 545, alt: 'In black, giving a thumbs-up' },
    { id: 'crop-black-phone', w: 215, h: 545, alt: 'In black, looking at a phone' },
    { id: 'crop-black-thinking', w: 205, h: 545, alt: 'In black, a hand on his chin, thinking' },
  ],
}
const withAll = (k: Omit<Kit, 'all'>): Kit => ({ ...k, all: [...k.triptych, ...k.mosaic] })
export const kits: Record<Mode, Kit> = { white: withAll(whiteKit), black: withAll(blackKit) }
