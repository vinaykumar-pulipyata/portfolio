import { about } from '../config/about'
import { profile } from '../config/profile'
import { useDesktop } from './DesktopContext'

const SECTIONS = [
  { id: 'welcome', label: 'Welcome', show: () => true },
  { id: 'resume', label: 'Resume', show: () => true },
  { id: 'story', label: 'About me', show: () => about.story.length > 0 },
  { id: 'focus', label: 'What I do', show: () => about.focus.length > 0 },
  { id: 'skills', label: 'Skills', show: () => Object.keys(about.skills).length > 0 },
] as const

const go = (id: string) =>
  document.getElementById(`about-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** Full-screen About app: sidebar (identity + navigation) and a scrolling content area. */
export default function AboutApp() {
  const { open } = useDesktop()
  const facts = Object.entries(about.facts)

  return (
    <div className="about">
      <aside className="about__side">
        <img className="about__photo" src={about.photo} alt={profile.name} draggable={false} />
        <h2 className="about__name">{profile.name}</h2>
        <p className="about__role">{profile.role}</p>

        <nav className="about__nav" aria-label="About sections">
          {SECTIONS.filter((s) => s.show()).map((s) => (
            <button key={s.id} onClick={() => go(s.id)}>{s.label}</button>
          ))}
        </nav>

        {facts.length > 0 && (
          <dl className="about__facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="about__cta">
          <button className="about__btn about__btn--primary" onClick={() => open('contact')}>
            Get in touch
          </button>
        </div>
      </aside>

      <article className="about__main">
        <section id="about-welcome" className="about__section">
          <h1 className="about__welcome">Welcome</h1>
          <p className="about__hello">I’m {profile.name}</p>

          {about.intro.map((p, i) => (
            <p key={i} className="about__lead">{p}</p>
          ))}

          <p className="about__lead">
            Thanks for stopping by my portfolio. If you have questions or just want to talk, use the{' '}
            <button className="about__link" onClick={() => open('contact')}>contact form</button>
            {profile.email && (
              <>
                {' '}or email me at <a href={`mailto:${profile.email}`}>{profile.email}</a>
              </>
            )}
            .
          </p>
        </section>

        <section id="about-resume" className="about__resume">
          <div className="about__resume-icon" aria-hidden="true">📄</div>
          <div>
            <h3>Looking for my resume?</h3>
            {about.resumeUrl ? (
              <a href={about.resumeUrl} download>Click here to download it</a>
            ) : (
              <button className="about__link" onClick={() => open('resume')}>
                Click here to view it
              </button>
            )}
          </div>
        </section>

        {about.story.length > 0 && (
          <section id="about-story" className="about__section">
            <h3>About me</h3>
            {about.story.map((p, i) => (
              <p key={i} className="about__lead">{p}</p>
            ))}
          </section>
        )}

        {about.focus.length > 0 && (
          <section id="about-focus" className="about__section">
            <h3>What I do</h3>
            <ul className="about__list">
              {about.focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        )}

        {Object.keys(about.skills).length > 0 && (
          <section id="about-skills" className="about__section">
            <h3>Skills</h3>
            {Object.entries(about.skills).map(([group, items]) => (
              <div key={group} className="about__skillgroup">
                <h4>{group}</h4>
                <ul className="about__chips">
                  {items.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}
      </article>
    </div>
  )
}
