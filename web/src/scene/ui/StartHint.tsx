import { useEffect, useSyncExternalStore } from 'react'
import { phoneSays } from '../phoneSays'
import './hint.css'

const touch = () => window.matchMedia('(pointer: coarse)').matches

/**
 * The instruction shown over the closed laptop. The laptop itself is the main target (clicking it
 * starts the sequence); this pill is the same action as a real button, so keyboard and screen-reader
 * users can start it too (Enter or Space work anywhere).
 */
export default function StartHint({ onStart, away = false }: { onStart: () => void; away?: boolean }) {
  const says = useSyncExternalStore(phoneSays.subscribe, phoneSays.get) // the phone's answer takes the place of the instruction
  const centered = useSyncExternalStore(phoneSays.subscribe, phoneSays.getCentered) // and while something is held up in the middle, there is no instruction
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

  if (centered && !says) return null
  return (
    <div className="hint">
      <button className={`hint__pill${says ? ' hint__pill--says' : ''}`} onClick={onStart} aria-label={says || (away ? 'Back to the laptop' : 'Start: open the laptop')} aria-live="polite">
        {!says && <span className="hint__dot" aria-hidden="true" />}
        {says || (away ? (touch() ? 'Tap the laptop to go back' : 'Click the laptop to go back') : touch() ? 'Tap the laptop to start' : 'Click the laptop to start')}
      </button>
    </div>
  )
}
