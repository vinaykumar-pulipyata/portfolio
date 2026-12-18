import { useRef, useState, type FormEvent } from 'react'
import { profile } from '../config/profile'

const MAX_MESSAGE = 2000

// Brand marks (Simple Icons, CC0), 24x24 viewBox.
const GITHUB_PATH =
  'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'
const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z'

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; text: string }
  | { kind: 'error'; text: string }

/**
 * Contact window.
 * - If profile.formEndpoint is set: POSTs the form there (JSON) and shows sent/error states.
 * - Otherwise: opens the visitor's mail app via mailto (needs profile.email).
 */
export default function ContactApp() {
  const form = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [count, setCount] = useState(0)
  const [copied, setCopied] = useState(false)

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setStatus({ kind: 'error', text: 'Could not copy. Select the address and copy it manually.' })
    }
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (f.get('website')) return // honeypot: bots fill hidden fields

    const data = {
      name: String(f.get('name') ?? '').trim(),
      email: String(f.get('email') ?? '').trim(),
      company: String(f.get('company') ?? '').trim(),
      message: String(f.get('message') ?? '').trim(),
    }

    if (profile.formEndpoint) {
      setStatus({ kind: 'sending' })
      try {
        const res = await fetch(profile.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        })
        if (!res.ok) throw new Error(String(res.status))
        form.current?.reset()
        setCount(0)
        setStatus({ kind: 'sent', text: 'Message sent. Thanks, I will get back to you soon.' })
      } catch {
        setStatus({
          kind: 'error',
          text: profile.email
            ? `Could not send. Please email ${profile.email} directly.`
            : 'Could not send. Please try again later.',
        })
      }
      return
    }

    if (!profile.email) {
      setStatus({ kind: 'error', text: 'Contact email is not configured yet.' })
      return
    }
    const body = `${data.message}\n\n— ${data.name}${data.company ? `, ${data.company}` : ''} (${data.email})`
    window.location.href =
      `mailto:${profile.email}?subject=${encodeURIComponent(`Portfolio message from ${data.name}`)}` +
      `&body=${encodeURIComponent(body)}`
    setStatus({ kind: 'sent', text: `Opening your email app. If nothing opens, write to ${profile.email} and paste your message.` })
  }

  const social: { label: string; href: string; path: string }[] = [
    { label: 'GitHub', href: profile.links.github, path: GITHUB_PATH },
    { label: 'LinkedIn', href: profile.links.linkedin, path: LINKEDIN_PATH },
  ]
  const sending = status.kind === 'sending'

  return (
    <form className="contact" ref={form} onSubmit={submit}>
      <div className="contact__head">
        <div>
          <h2>Contact</h2>
          <p className="contact__sub">{profile.name} · {profile.role}</p>
        </div>
        <div className="contact__social">
          {social.map((s) => (
            <a
              key={s.label}
              href={s.href || undefined}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!s.href}
              title={s.href ? s.label : `${s.label} (link not set yet)`}
              aria-label={s.label}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                <path d={s.path} />
              </svg>
              <span className="sr-only">{s.label}</span>
            </a>
          ))}
        </div>
      </div>

      <p className="contact__intro">
        Have an opportunity, a question, or just want to say hi? Send a message below
        {profile.email ? ' or reach me by email.' : '.'}
      </p>

      {profile.email && (
        <div className="contact__email">
          <strong>Email:</strong>
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <button
            type="button"
            className="contact__copy"
            onClick={copyEmail}
            aria-label={copied ? 'Email copied' : 'Copy email address'}
            title={copied ? 'Copied!' : 'Copy email'}
          >
            {copied ? (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#1b7f3b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 8.5l3.2 3.2L13 4.8" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
                <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" />
                <path d="M10.5 5.5V3.6a1.6 1.6 0 0 0-1.6-1.6H3.6A1.6 1.6 0 0 0 2 3.6v5.3a1.6 1.6 0 0 0 1.6 1.6h1.9" />
              </svg>
            )}
          </button>
        </div>
      )}

      <label>
        <span>Your name <span className="contact__req">*</span></span>
        <input name="name" required maxLength={100} placeholder="Name" autoComplete="name" />
      </label>
      <label>
        <span>Email <span className="contact__req">*</span></span>
        <input name="email" type="email" required maxLength={200} placeholder="Email" autoComplete="email" />
      </label>
      <label>
        <span>Company (optional)</span>
        <input name="company" maxLength={100} placeholder="Company" autoComplete="organization" />
      </label>
      <label>
        <span>Message <span className="contact__req">*</span></span>
        <textarea
          name="message"
          required
          maxLength={MAX_MESSAGE}
          placeholder="Message"
          onChange={(e) => setCount(e.target.value.length)}
        />
        <span className="contact__count">{count}/{MAX_MESSAGE}</span>
      </label>

      {/* honeypot: hidden from people, tempting to bots */}
      <input name="website" className="contact__hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <span className="contact__note">
        <span className="contact__req">*</span> = required
      </span>

      <div className="contact__actions">
        <button className="contact__send" type="submit" disabled={sending}>
          {sending ? 'Sending…' : profile.formEndpoint ? 'Send Message' : 'Open in email app'}
        </button>
      </div>

      {status.kind !== 'idle' && status.kind !== 'sending' && (
        <p className={`contact__status contact__status--${status.kind}`} role="status">
          {status.text}
        </p>
      )}
    </form>
  )
}
