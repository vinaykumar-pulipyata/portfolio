import { useEffect } from 'react'
import './hint.css'

const touch = () => window.matchMedia('(pointer: coarse)').matches

/**
 * The instruction shown over the closed laptop. The laptop itself is the main target (clicking it
 * starts the sequence); this pill is the same action as a real button, so keyboard and screen-reader
 * users can start it too (Enter or Space work anywhere).
 */
export default function StartHint({ onStart }: { onStart: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onStart()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onStart])

  return (
    <div className="hint">
      <button className="hint__pill" onClick={onStart} aria-label="Start: open the laptop">
        <span className="hint__dot" aria-hidden="true" />
        {touch() ? 'Tap the laptop to start' : 'Click the laptop to start'}
      </button>
    </div>
  )
}
