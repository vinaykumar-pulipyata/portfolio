import { useSyncExternalStore } from 'react'

/**
 * The preparation steps shown as lines on the boot screen, in order. Each one is reported by the
 * code that really does the work (the scene builds its lighting studio, textures, laptop and so on
 * while the boot screen covers it), so a line ticks only when its step has actually finished.
 */
export const BOOT_TASKS = [
  { id: 'three', label: 'three.js engine' },
  { id: 'lighting', label: 'studio lighting' },
  { id: 'textures', label: 'textures' },
  { id: 'laptop', label: 'laptop model' },
  { id: 'keyboard', label: 'keyboard' },
  { id: 'desk', label: 'desk and props' },
  { id: 'shaders', label: 'shaders' },
  { id: 'icons', label: 'icons' },
] as const

export type TaskId = (typeof BOOT_TASKS)[number]['id']
export type TaskStatus = 'pending' | 'done' | 'error'
type State = Readonly<Record<TaskId, TaskStatus>>

// Module state, so a step that finishes before the boot screen mounts is not forgotten, and a
// second boot (after Shut Down) sees everything already done.
let state = Object.fromEntries(BOOT_TASKS.map((t) => [t.id, 'pending'])) as State
const listeners = new Set<() => void>()

const set = (id: TaskId, next: TaskStatus) => {
  if (state[id] === next || state[id] === 'done') return // done is final
  state = { ...state, [id]: next }
  listeners.forEach((l) => l())
}

export const markDone = (id: TaskId) => set(id, 'done')
export const markFailed = (id: TaskId) => set(id, 'error')

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}

/** Status of every boot step; changes identity whenever any step changes. */
export const useBootStatus = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
