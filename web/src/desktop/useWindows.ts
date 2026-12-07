import { useReducer } from 'react'
import { appById, type AppId } from './apps'

export const MENU_H = 28

export interface WinState {
  id: AppId
  x: number
  y: number
  /** Set when the window opened at a size derived from the screen (AppDef.fill). */
  w?: number
  h?: number
  /** Opened with the slow intro animation (auto-open on first load). */
  slow?: boolean
  z: number
  minimized: boolean
  zoomed: boolean
}

interface State {
  wins: Partial<Record<AppId, WinState>>
  zTop: number
  spawned: number
}

type Action =
  | { type: 'open'; id: AppId; vw: number; vh: number; slow?: boolean }
  | { type: 'focus'; id: AppId }
  | { type: 'close'; id: AppId }
  | { type: 'minimize'; id: AppId }
  | { type: 'zoom'; id: AppId }
  | { type: 'move'; id: AppId; x: number; y: number }

function reducer(s: State, a: Action): State {
  const w = s.wins[a.id]
  switch (a.type) {
    case 'open': {
      const z = s.zTop + 1
      if (w) {
        // already open: restore + raise
        return { ...s, zTop: z, wins: { ...s.wins, [a.id]: { ...w, minimized: false, z } } }
      }
      const { size, fill, fillW } = appById(a.id)
      const DOCK_H = 100
      let x: number, y: number, ww: number | undefined, hh: number | undefined
      if (fill) {
        // centred in the area between the menu bar and the dock
        const areaH = a.vh - MENU_H - DOCK_H
        ww = Math.round(a.vw * (fillW ?? fill))
        hh = Math.round(Math.min(a.vh * fill, areaH - 8))
        x = Math.round((a.vw - ww) / 2)
        y = Math.round(MENU_H + (areaH - hh) / 2)
      } else {
        const n = s.spawned % 6
        x = Math.max(8, Math.min(a.vw - size.w - 8, (a.vw - size.w) / 2 + (n - 2) * 34))
        y = Math.max(MENU_H + 8, Math.min(a.vh - size.h - 100, 70 + n * 30))
      }
      return {
        zTop: z,
        spawned: s.spawned + 1,
        wins: { ...s.wins, [a.id]: { id: a.id, x, y, w: ww, h: hh, z, minimized: false, zoomed: false, slow: a.slow } },
      }
    }
    case 'focus': {
      if (!w || w.z === s.zTop) return s
      const z = s.zTop + 1
      return { ...s, zTop: z, wins: { ...s.wins, [a.id]: { ...w, z } } }
    }
    case 'close': {
      const wins = { ...s.wins }
      delete wins[a.id]
      return { ...s, wins }
    }
    case 'minimize':
      return w ? { ...s, wins: { ...s.wins, [a.id]: { ...w, minimized: true } } } : s
    case 'zoom':
      return w ? { ...s, wins: { ...s.wins, [a.id]: { ...w, zoomed: !w.zoomed } } } : s
    case 'move':
      return w ? { ...s, wins: { ...s.wins, [a.id]: { ...w, x: a.x, y: a.y } } } : s
  }
}

export function useWindows() {
  return useReducer(reducer, { wins: {}, zTop: 10, spawned: 0 })
}
