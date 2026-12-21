import { useState } from 'react'
import { profile } from '../../config/profile'
import { GITHUB_PATH, LINKEDIN_PATH } from '../brandIcons'
import ContactForm from '../ContactForm'
import DinoGame from '../DinoGame'

const YEAR = new Date().getFullYear()

/** The last page: the address, large, then the form, the game, and the foot of the page: the copyright and the two profiles. */
export default function Contact() {
  const [hint, setHint] = useState('Tap, or press Space, to play')
  return (
    <section className="contact" id="contact" data-theme="dark" aria-labelledby="contact-h">
      <p className="label rv">Contact</p>
      <h2 className="contact__big rv" id="contact-h">
        Let’s talk.
      </h2>
      {profile.email && (
        <a className="contact__mail rv" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
      )}
      <div className="contact__grid">
        <p className="contact__lead rv">Have an opportunity, a question, or just want to say hi? Write below.</p>
        <div className="rv">
          <ContactForm />
        </div>
      </div>
      <footer className="foot">
        <div className="contact__game rv">
          <DinoGame onLabel={setHint} />
        </div>
        <div className="foot__row">
          <p>
            © {YEAR} {profile.name}
          </p>
          <p className="foot__hint" aria-live="polite">
            {hint}
          </p>
          <nav className="foot__links" aria-label="Profiles">
            {profile.links.github && (
              <a href={profile.links.github} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d={GITHUB_PATH} />
                </svg>
                GitHub
              </a>
            )}
            {profile.links.linkedin && (
              <a href={profile.links.linkedin} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d={LINKEDIN_PATH} />
                </svg>
                LinkedIn
              </a>
            )}
          </nav>
        </div>
      </footer>
    </section>
  )
}
