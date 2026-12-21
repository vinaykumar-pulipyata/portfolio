import LottieIcon from './LottieIcon'
import checkIcon from './lottie/check.json'
import { useRef, useState, type FormEvent } from 'react'
import { profile } from '../config/profile'

const MAX_MESSAGE = 2000

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; text: string } | { kind: 'error'; text: string }

/**
 * The contact form.
 * - If profile.formEndpoint is set: POSTs the form there (JSON) and shows sent/error states.
 * - Otherwise: opens the visitor's mail app via mailto (needs profile.email), and says so.
 */
export default function ContactForm() {
  const form = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [count, setCount] = useState(0)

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
        setStatus({ kind: 'error', text: profile.email ? `Could not send. Please email ${profile.email} directly.` : 'Could not send. Please try again later.' })
      }
      return
    }

    if (!profile.email) {
      setStatus({ kind: 'error', text: 'Contact email is not configured yet.' })
      return
    }
    const body = `${data.message}\n\n— ${data.name}${data.company ? `, ${data.company}` : ''} (${data.email})`
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(`Portfolio message from ${data.name}`)}&body=${encodeURIComponent(body)}`
    setStatus({ kind: 'sent', text: `Opening your email app. If nothing opens, write to ${profile.email} and paste your message.` })
  }

  const sending = status.kind === 'sending'
  return (
    <form className="cf" ref={form} onSubmit={submit}>
      <label>
        <span>Your name</span>
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label>
        <span>Email</span>
        <input name="email" type="email" required maxLength={200} autoComplete="email" />
      </label>
      <label className="cf__wide">
        <span>Company (optional)</span>
        <input name="company" maxLength={100} autoComplete="organization" />
      </label>
      <label className="cf__wide">
        <span>Message</span>
        <textarea name="message" required maxLength={MAX_MESSAGE} rows={4} onChange={(e) => setCount(e.target.value.length)} />
        <small>
          {count}/{MAX_MESSAGE}
        </small>
      </label>
      {/* honeypot: hidden from people, tempting to bots */}
      <input name="website" className="cf__hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="cf__wide cf__actions">
        <button className="btn btn--dark" type="submit" disabled={sending}>
          {sending ? 'Sending…' : profile.formEndpoint ? 'Send message' : 'Open in email app'}
        </button>
        {status.kind !== 'idle' && status.kind !== 'sending' && (
          <p className={`cf__status cf__status--${status.kind}`} role="status">
            {status.kind === 'sent' && <LottieIcon data={checkIcon} size={28} style={{ verticalAlign: 'middle', marginRight: 8 }} />}
            {status.text}
          </p>
        )}
      </div>
    </form>
  )
}
