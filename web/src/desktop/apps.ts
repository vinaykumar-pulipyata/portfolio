export type AppId = 'about' | 'projects' | 'learnings' | 'contact' | 'resume' | 'terminal'

export interface AppDef {
  id: AppId
  /** Dock tooltip (section name shown on hover). */
  name: string
  /** Window title. */
  title: string
  /** Dock icon image in /public/icons. Falls back to glyph + tile if missing. */
  icon: string
  glyph: string
  tile: string
  /** Default size. h is also the height estimate used for initial placement. */
  size: { w: number; h: number }
  /** Height follows the content (capped to the screen) instead of using size.h. */
  fit?: boolean
  /** Opens centred at this fraction of the screen (e.g. 0.9), above the dock. Overrides size. */
  fill?: number
  dark?: boolean
}

// Dock order. Sections per SPEC.md 3.1.
export const apps: AppDef[] = [
  { id: 'about', icon: '/icons/about.svg', name: 'About', title: 'About', glyph: '🙂', tile: 'linear-gradient(#5ec8ff,#1f6fe0)', size: { w: 900, h: 600 }, fill: 0.9 },
  { id: 'projects', icon: '/icons/projects.png', name: 'Projects', title: 'Projects', glyph: '🧭', tile: 'linear-gradient(#7ee2ff,#2f8cff)', size: { w: 760, h: 480 } },
  { id: 'learnings', icon: '/icons/learnings.png', name: 'Learnings', title: 'Learnings', glyph: '📝', tile: 'linear-gradient(#ffe27a,#f5b800)', size: { w: 620, h: 440 } },
  { id: 'resume', icon: '/icons/resume.png', name: 'Resume', title: 'Resume.pdf', glyph: '📄', tile: 'linear-gradient(#ffb36b,#ef6a2a)', size: { w: 700, h: 500 } },
  { id: 'terminal', icon: '/icons/terminal.png', name: 'Terminal', title: 'Terminal', glyph: '⌨️', tile: 'linear-gradient(#444,#111)', size: { w: 900, h: 560 }, fill: 0.7, dark: true },
  { id: 'contact', icon: '/icons/contact.png', name: 'Contact', title: 'Contact', glyph: '✉️', tile: 'linear-gradient(#6fb6ff,#2d6cf0)', size: { w: 680, h: 700 }, fit: true },
]

export const appById = (id: AppId) => apps.find((a) => a.id === id)!
