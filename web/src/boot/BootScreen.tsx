import { useEffect, useMemo, useRef, useState } from 'react'
import { assetManifest } from '../config/assets'
import { loadAssets, type AssetProgress } from './loadAssets'
import './BootScreen.css'

const MIN_DISPLAY_MS = 2000 // boot is never shorter than this, but never cut off early
const HANDOFF_MS = 500 // pause on "boot complete" before moving on

type Status = 'pending' | 'done' | 'error'

export default function BootScreen({ onComplete }: { onComplete: () => void }) {
  const assets = assetManifest
  const [status, setStatus] = useState<Record<string, Status>>({})
  const [progress, setProgress] = useState<Record<string, AssetProgress>>({})
  const [elapsed, setElapsed] = useState(0)
  const completed = useRef(false)

  // Real loading
  useEffect(() => {
    return loadAssets(assets, {
      onProgress: (id, p) => setProgress((s) => ({ ...s, [id]: p })),
      onDone: (id) => setStatus((s) => ({ ...s, [id]: 'done' })),
      onError: (id, err) => {
        console.error(`[boot] failed to load ${id}`, err)
        setStatus((s) => ({ ...s, [id]: 'error' }))
      },
    })
  }, [assets])

  // Clock for the minimum display time and the typed-out reveal
  useEffect(() => {
    const start = performance.now()
    const t = setInterval(() => setElapsed(performance.now() - start), 50)
    return () => clearInterval(t)
  }, [])

  const settled = assets.every((a) => status[a.id] === 'done' || status[a.id] === 'error')
  const failed = assets.filter((a) => status[a.id] === 'error')

  // Lines are revealed one by one across the minimum display time.
  const revealed = Math.min(
    assets.length,
    Math.floor((elapsed / MIN_DISPLAY_MS) * assets.length) + 1,
  )

  // Real byte progress where the server reports sizes, else count of finished assets.
  const realPct = useMemo(() => {
    const known = assets.filter((a) => (progress[a.id]?.total ?? 0) > 0)
    if (known.length === assets.length) {
      let loaded = 0
      let total = 0
      for (const a of assets) {
        const p = progress[a.id]
        loaded += status[a.id] === 'done' ? p.total : p.loaded
        total += p.total
      }
      return total ? loaded / total : 0
    }
    return assets.filter((a) => status[a.id] === 'done').length / assets.length
  }, [assets, progress, status])

  const timePct = Math.min(1, elapsed / MIN_DISPLAY_MS)
  const ready = settled && elapsed >= MIN_DISPLAY_MS
  const pct = ready ? 1 : Math.min(realPct, timePct, 0.99)

  useEffect(() => {
    if (!ready || completed.current) return
    const t = setTimeout(() => {
      completed.current = true
      onComplete()
    }, HANDOFF_MS)
    return () => clearTimeout(t)
  }, [ready, onComplete])

  const skip = () => {
    if (completed.current) return
    completed.current = true
    onComplete()
  }

  const bar = 24
  const filled = Math.round(pct * bar)

  return (
    <main className="boot" aria-label="Loading">
      <div className="boot__term">
        <p className="boot__dim">Portfolio BIOS v1.0</p>
        <p className="boot__dim">&nbsp;</p>

        {assets.slice(0, revealed).map((a) => {
          const s = status[a.id]
          return (
            <p key={a.id}>
              loading {a.label}…{' '}
              {s === 'error' ? (
                <span className="boot__err">failed</span>
              ) : s === 'done' ? (
                <span className="boot__ok">✓</span>
              ) : (
                <span className="boot__dim">…</span>
              )}
            </p>
          )
        })}

        <p className="boot__bar" aria-hidden="true">
          [{'█'.repeat(filled)}
          {'░'.repeat(bar - filled)}] {Math.round(pct * 100)}%
        </p>

        {ready && (
          <p className="boot__ok">
            {failed.length
              ? `boot complete with ${failed.length} error(s)`
              : 'boot complete'}
            <span className="boot__cursor">█</span>
          </p>
        )}
      </div>

      <button className="boot__skip" onClick={skip}>
        Skip
      </button>
    </main>
  )
}