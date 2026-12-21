import { useEffect, useState } from 'react'

// 12-hour clock with AM/PM, independent of the visitor's locale.
const fmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

interface BatteryManager extends EventTarget {
  level: number
  charging: boolean
}
interface NetworkInfo extends EventTarget {
  effectiveType?: string
  type?: string
  downlink?: number
}
type Nav = Navigator & { getBattery?: () => Promise<BatteryManager>; connection?: NetworkInfo }

/** Real battery state. Chromium only: returns null where the browser doesn't expose it. */
function useBattery() {
  const [b, setB] = useState<{ pct: number; charging: boolean } | null>(null)
  useEffect(() => {
    const nav = navigator as Nav
    if (!nav.getBattery) return
    let batt: BatteryManager | undefined
    let dead = false
    const read = () => batt && !dead && setB({ pct: Math.round(batt.level * 100), charging: batt.charging })
    nav
      .getBattery()
      .then((m) => {
        batt = m
        read()
        m.addEventListener('levelchange', read)
        m.addEventListener('chargingchange', read)
      })
      .catch(() => {})
    return () => {
      dead = true
      batt?.removeEventListener('levelchange', read)
      batt?.removeEventListener('chargingchange', read)
    }
  }, [])
  return b
}

/** Real online/offline state, plus connection details where the browser has them. */
function useNetwork() {
  const get = () => {
    const c = (navigator as Nav).connection
    return {
      online: navigator.onLine,
      detail: [c?.type, c?.effectiveType?.toUpperCase(), c?.downlink && `${c.downlink} Mbps`]
        .filter(Boolean)
        .join(' · '),
    }
  }
  const [n, setN] = useState(get)
  useEffect(() => {
    const update = () => setN(get())
    const c = (navigator as Nav).connection
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    c?.addEventListener('change', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      c?.removeEventListener('change', update)
    }
  }, [])
  return n
}

function WifiIcon({ online }: { online: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity={online ? 1 : 0.4}>
      <path d="M1 4.2a10 10 0 0 1 14 0" />
      <path d="M3.5 6.8a6.5 6.5 0 0 1 9 0" />
      <path d="M6 9.2a3 3 0 0 1 4 0" />
      <circle cx="8" cy="11" r="0.6" fill="currentColor" />
      {!online && <path d="M2 1l12 10" />}
    </svg>
  )
}

export default function MenuBar({ onDeskMode }: { onDeskMode?: () => void }) {
  const [now, setNow] = useState(() => new Date())
  const battery = useBattery()
  const net = useNetwork()

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])

  return (
    <header className="menubar">
      <div className="menubar__left">
        <span className="menubar__logo">VKP</span>
        {onDeskMode && (
          <button type="button" className="menubar__desk" onClick={onDeskMode}>
            Desk mode
          </button>
        )}
      </div>
      <div className="menubar__right">
        <span
          className="menubar__status"
          title={net.online ? `Online${net.detail ? ` · ${net.detail}` : ''}` : 'Offline'}
          role="img"
          aria-label={net.online ? `Online${net.detail ? `, ${net.detail}` : ''}` : 'Offline'}
        >
          <WifiIcon online={net.online} />
        </span>
        {battery && (
          <span
            className="menubar__status"
            title={`Battery ${battery.pct}%${battery.charging ? ' (charging)' : ''}`}
          >
            {battery.charging ? '⚡' : '🔋'} {battery.pct}%
          </span>
        )}
        <time dateTime={now.toISOString()}>{fmt.format(now)}</time>
      </div>
    </header>
  )
}
