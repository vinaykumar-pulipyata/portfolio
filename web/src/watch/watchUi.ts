// What the watch's two view buttons need to know: whether it is in your hands, and which view you chose.
import { useSyncExternalStore } from 'react'

export type WatchView = '3d' | 'exploded'
interface State {
  held: boolean
  view: WatchView
}
let state: State = { held: false, view: '3d' }
const listeners = new Set<() => void>()

export const watchUi = {
  get: () => state,
  set(patch: Partial<State>) {
    const next = { ...state, ...patch }
    if (next.held === state.held && next.view === state.view) return
    state = next
    listeners.forEach((l) => l())
  },
  /** Called every frame by the watch: the buttons appear when it is in your hands, and it always starts in the 3D view. */
  sync(held: boolean) {
    if (held === state.held) return
    watchUi.set(held ? { held: true, view: '3d' } : { held: false, view: '3d' })
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}
export const useWatchUi = () => useSyncExternalStore(watchUi.subscribe, watchUi.get)
