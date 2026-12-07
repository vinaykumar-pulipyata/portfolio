import { useEffect, useRef } from 'react'
import { profile } from '../config/profile'
import './TitleScreen.css'

const YEAR = new Date().getFullYear()
/** How long the title stays on the laptop's screen before the desktop loads (ms). */
const SHOW_MS = 2000

interface Props {
  onBegin: () => void
  /** Set by the parent once begin was triggered; fades the overlay out. */
  leaving: boolean
}

/** Overlay shown on the laptop's screen: the name for two seconds, then the desktop loads by itself. */
export default function TitleScreen({ onBegin, leaving }: Props) {
  const began = useRef(false)

  useEffect(() => {
    const t = setTimeout(() => {
      if (began.current) return
      began.current = true
      onBegin()
    }, SHOW_MS)
    return () => clearTimeout(t)
    // onBegin is stable for the life of the title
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
      </div>

      <p className="title__footer">v1.0 · © {YEAR} {profile.name}</p>
    </main>
  )
}
