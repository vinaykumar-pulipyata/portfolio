import { useEffect, useRef, useState } from 'react'
import { BOOT_TASKS, useBootStatus } from './loading'
import './BootScreen.css'

const MIN_DISPLAY_MS = 2000 // boot is never shorter than this, but never cut off early
const GIVE_UP_MS = 12000 // a step that never reports in is shown as failed, and the boot carries on
const HANDOFF_MS = 500 // pause on "boot complete" before moving on

export default function BootScreen({ onComplete }: { onComplete: () => void }) {
  const status = useBootStatus()
  const [elapsed, setElapsed] = useState(0)
  const completed = useRef(false)

  // Clock for the minimum display time and the typed-out reveal
  useEffect(() => {
    const start = performance.now()
    const t = setInterval(() => setElapsed(performance.now() - start), 50)
    return () => clearInterval(t)
  }, [])

  // after the time limit, a step that still has not reported counts as failed
  const gaveUp = elapsed >= GIVE_UP_MS
  const statusOf = (id: (typeof BOOT_TASKS)[number]['id']) =>
    status[id] === 'pending' && gaveUp ? 'error' : status[id]

  const settled = BOOT_TASKS.every((t) => statusOf(t.id) !== 'pending')
  const failed = BOOT_TASKS.filter((t) => statusOf(t.id) === 'error')

  // Lines are revealed one by one across the minimum display time.
  const revealed = Math.min(
    BOOT_TASKS.length,
    Math.floor((elapsed / MIN_DISPLAY_MS) * BOOT_TASKS.length) + 1,
  )

  // Progress is the share of steps finished. (The steps have no byte sizes, so this is a count, not a download percentage.)
  const realPct = BOOT_TASKS.filter((t) => status[t.id] === 'done').length / BOOT_TASKS.length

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

        {BOOT_TASKS.slice(0, revealed).map((t) => {
          const st = statusOf(t.id)
          return (
            <p key={t.id}>
              loading {t.label}…{' '}
              {st === 'error' ? (
                <span className="boot__err">failed</span>
              ) : st === 'done' ? (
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