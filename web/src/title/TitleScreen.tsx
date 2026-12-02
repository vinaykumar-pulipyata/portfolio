import { useEffect, useRef } from 'react'
import { profile } from '../config/profile'
import './TitleScreen.css'

const isTouch = () => window.matchMedia('(pointer: coarse)').matches
const YEAR = new Date().getFullYear()

interface Props {
  onBegin: () => void
  /** Set by the parent once begin was triggered; fades the overlay out. */
  leaving: boolean
}

/** Overlay shown on top of the 3D scene (the closed laptop is the backdrop). */
export default function TitleScreen({ onBegin, leaving }: Props) {
  const began = useRef(false)
  const btn = useRef<HTMLButtonElement>(null)
  const touch = isTouch()

  const begin = () => {
    if (began.current) return
    began.current = true
    onBegin()
  }

  useEffect(() => {
    btn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') begin()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // begin only touches refs and a stable callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <main className={`title${leaving ? ' title--leaving' : ''}`} aria-hidden={leaving}>
      <div className="title__content">
        <h1 className="title__name">
          {profile.name}
          <br />
          Portfolio
        </h1>
        <button ref={btn} className="title__begin" onClick={begin} tabIndex={leaving ? -1 : 0}>
          {touch ? 'Tap to begin' : 'Press Enter to begin'}
          <span className="title__cursor" aria-hidden="true">█</span>
        </button>
      </div>

      <p className="title__footer">v1.0 · © {YEAR} {profile.name}</p>
    </main>
  )
}