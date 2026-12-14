import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useDesktop } from './DesktopContext'
import MatrixRain from './MatrixRain'
import { PROMPT, complete, isTheme, run, type Theme } from './terminalCommands'

const THEME_KEY = 'portfolio-terminal-theme'
const loadTheme = (): Theme => {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return isTheme(t) ? t : 'green'
  } catch {
    return 'green' // storage can be blocked (private mode)
  }
}

type Line = { kind: 'in' | 'out' | 'err'; text: string }

/**
 * For an output row made of a command and a description in columns ("  github               open my GitHub ..."): the width of the
 * first column in characters, i.e. where the description starts; otherwise null. Such a row gets a hanging indent when it wraps.
 */
const columnOf = (text: string) => /^ {2}\S.*? {2,}(?=\S)/.exec(text)?.[0].length ?? null

/** What the terminal shows on open: the output of `help`, as if it had just been typed. */
const initialLines = (): Line[] => [
  { kind: 'in', text: `${PROMPT} help` },
  ...run('help').lines.map((text) => ({ kind: 'out' as const, text })),
  { kind: 'out', text: '' },
]

/** Interactive terminal: a real input, history (↑/↓), Tab completion and a few easter eggs. */
export default function TerminalApp() {
  const { close } = useDesktop()
  const [lines, setLines] = useState<Line[]>(initialLines)
  const [value, setValue] = useState('')
  const [theme, setTheme] = useState<Theme>(loadTheme)
  const [matrix, setMatrix] = useState(false)
  const [busy, setBusy] = useState(false) // a streamed command is still printing
  const history = useRef<string[]>([])
  const cursor = useRef(0) // position while browsing history
  const input = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    input.current?.focus()
    const pending = timers.current
    return () => pending.forEach(clearTimeout) // stop streaming if the window closes
  }, [])

  // keep the newest output in view (scrolls only this pane, never the page)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines])

  const print = (add: Line[]) => setLines((l) => [...l, ...add])

  const submit = () => {
    const raw = value
    print([{ kind: 'in', text: `${PROMPT} ${raw}` }])
    setValue('')
    if (!raw.trim()) return
    history.current.push(raw)
    cursor.current = history.current.length

    const res = run(raw)
    if (res.lines.length) {
      print(res.lines.map((text) => ({ kind: res.error ? ('err' as const) : ('out' as const), text })))
    }
    const a = res.action
    if (a?.type === 'clear') setLines([])
    else if (a?.type === 'url') window.open(a.url, '_blank', 'noopener,noreferrer')
    else if (a?.type === 'theme') {
      setTheme(a.name)
      try {
        localStorage.setItem(THEME_KEY, a.name)
      } catch {
        /* storage blocked: the theme just won't persist */
      }
    } else if (a?.type === 'exit') {
      setBusy(true) // lock the input while the window closes
      timers.current.push(setTimeout(() => close('terminal'), 350)) // let "logout" show first
    } else if (a?.type === 'stream') {
      setBusy(true)
      a.lines.forEach((text, i) => {
        timers.current.push(
          setTimeout(() => {
            print([{ kind: 'out', text }])
            if (i === a.lines.length - 1) setBusy(false)
          }, a.delay * (i + 1)),
        )
      })
    } else if (a?.type === 'matrix') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        print([{ kind: 'out', text: 'matrix: animation skipped because reduced motion is on.' }])
      } else {
        setMatrix(true)
      }
    }
  }

  const stopMatrix = useCallback(() => setMatrix(false), [])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (busy) {
      e.preventDefault()
      if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        timers.current.forEach(clearTimeout) // abort the running command
        timers.current = []
        setBusy(false)
        print([{ kind: 'in', text: '^C' }])
      }
      return
    }
    if (matrix) {
      e.preventDefault() // any key ends the animation
      stopMatrix()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (history.current.length === 0) return
      cursor.current = Math.max(0, cursor.current - 1)
      setValue(history.current[cursor.current])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      cursor.current = Math.min(history.current.length, cursor.current + 1)
      setValue(history.current[cursor.current] ?? '')
    } else if (e.key === 'Tab') {
      e.preventDefault()
      setValue(complete(value))
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      setLines([])
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault()
      print([{ kind: 'in', text: `${PROMPT} ${value}^C` }])
      setValue('')
    }
  }

  return (
    <div className={`term-wrap term--${theme}`}>
    <div
      className="term"
      ref={scroller}
      // clicking anywhere focuses the input, unless the visitor is selecting text
      onClick={() => !window.getSelection()?.toString() && input.current?.focus()}
    >
      <div role="log" aria-live="polite">
        {lines.map((l, i) => {
          const col = l.kind === 'out' ? columnOf(l.text) : null
          return (
            <div key={i} className={`term__line term__line--${l.kind}${col ? ' term__line--cols' : ''}`} style={col ? ({ '--col': `${col}ch` } as CSSProperties) : undefined}>
              {l.text || ' '}
            </div>
          )
        })}
      </div>

      <label className="term__row">
        <span className="term__prompt">{PROMPT}</span>
        <input
          ref={input}
          className="term__input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          readOnly={busy}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          aria-label="Terminal input"
        />
      </label>
    </div>
    {matrix && <MatrixRain onExit={stopMatrix} />}
    </div>
  )
}
