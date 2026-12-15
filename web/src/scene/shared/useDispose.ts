import { useEffect } from 'react'

/** Free GPU memory for anything a component created by hand. */
export function useDispose(items: { dispose: () => void }[]) {
  useEffect(() => () => items.forEach((i) => i.dispose()), [items])
}
