import { useCallback, useEffect, useRef, type RefObject } from 'react'

// What the things you can pick up (the phone, the Tumbler, the Black Pearl, the watch) have in common: a `held` ref says whether one is in your
// hands, Esc lets go of it, and, on the ones you can turn, dragging turns it while it is held.

/** Let go of a held thing (put it back). */
export const release = (r: { current: boolean }) => {
  r.current = false
}

/** Esc lets go of `held`. */
export function useEscapeToRelease(held: RefObject<boolean>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') release(held)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held])
}

/**
 * Dragging turns a held thing: `turn(dx, dy)` is called with how far the pointer has moved since the last event. Call the function this
 * returns, with the pointer's position, from the pointer-down handler (only while the thing is held) to start a drag; a release anywhere ends it.
 */
export function useDragToTurn(turn: (dx: number, dy: number) => void): (x: number, y: number) => void {
  const last = useRef<{ x: number; y: number } | null>(null)
  const turnRef = useRef(turn)
  useEffect(() => {
    turnRef.current = turn
  })
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = last.current
      if (!d) return
      turnRef.current(e.clientX - d.x, e.clientY - d.y)
      d.x = e.clientX
      d.y = e.clientY
    }
    const up = () => {
      last.current = null
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])
  return useCallback((x: number, y: number) => {
    last.current = { x, y }
  }, [])
}
