import { useWatchUi, watchUi, type WatchView } from './watchUi'
import './watchView.css'

const OPTIONS: { id: WatchView; label: string; hint: string }[] = [
  { id: '3d', label: '3D view', hint: 'The whole watch: drag to turn it' },
  { id: 'exploded', label: 'Exploded view', hint: 'Every part, apart' },
]

/** In the top right while the Seiko is in your hands: choose between the whole watch and the exploded one. */
export default function WatchViewOptions() {
  const { held, view } = useWatchUi()
  if (!held) return null
  return (
    <div className="wview" role="group" aria-label="Watch view">
      <div className="wview__buttons">
        {OPTIONS.map((o) => (
          <button key={o.id} className={`wview__btn${view === o.id ? ' wview__btn--on' : ''}`} aria-pressed={view === o.id} title={o.hint} onClick={() => watchUi.set({ view: o.id })}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="wview__hint">Drag to turn · Esc to put it back</p>
    </div>
  )
}
