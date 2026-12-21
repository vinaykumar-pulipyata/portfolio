import { useSyncExternalStore } from 'react'

/**
 * The preparation steps the loading screen waits for, in order. Each one is reported by the
 * code that really does the work (the scene builds its lighting studio, textures, laptop and so on
 * while the loading screen covers it), so the loading screen waits for each step to have actually finished.
 */
export const BOOT_TASKS = [
  { id: 'three' },
  { id: 'lighting' },
  { id: 'textures' },
  { id: 'laptop' },
  { id: 'keyboard' },
  { id: 'desk' },
  { id: 'shaders' },
  { id: 'icons' },
] as const

export type TaskId = (typeof BOOT_TASKS)[number]['id']
export type TaskStatus = 'pending' | 'done' | 'error'
type State = Readonly<Record<TaskId, TaskStatus>>

// Module state, so a step that finishes before the loading screen mounts is not forgotten, and a
// second start (after Shut Down) sees everything already done.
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
