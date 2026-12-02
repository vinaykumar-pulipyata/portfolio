import { useEffect, useRef, useState } from 'react'
import { about } from '../config/about'
import { profile } from '../config/profile'
import { useDesktop } from './DesktopContext'

const SECTIONS = [
  { id: 'welcome', label: 'Welcome', show: () => true },
  { id: 'story', label: 'About me', show: () => about.story.length > 0 },
  { id: 'focus', label: 'What I do', show: () => about.focus.length > 0 },
  { id: 'experience', label: 'Experience', show: () => true },
  { id: 'education', label: 'Education', show: () => true },
  { id: 'skills', label: 'Skills', show: () => true },
  { id: 'projects', label: 'Projects', show: () => true },
  { id: 'resume', label: 'Resume', show: () => true },
] as const

type SectionId = (typeof SECTIONS)[number]['id']
/** Experience and Education share one continuous view, so "education" is never a view by itself. */
type ViewId = Exclude<SectionId, 'education'>

interface TimelineEntry {
  key: string
  /** Entries with the same group in a row show the logo only once. */
  group: string
  logo?: string
  /** Shown in the node when there is no logo. */
  glyph: string
  title: string
  sub: string
  period: string
  points: string[]
}

/** Vertical timeline: logo node with the period under it, card on the right, reveals on scroll. */
function Timeline({ items }: { items: TimelineEntry[] }) {
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const els = Array.from(list.current?.querySelectorAll<HTMLElement>('.tl__item') ?? [])
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('tl__item--in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('tl__item--in')
            io.unobserve(e.target)
          }
        }
      },
      { threshold: 0.15 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  if (items.length === 0) return <p className="about__empty">Details coming soon.</p>

  return (
    <ol className="tl" ref={list}>
      {items.map((e, i) => {
        const current = /present|current/i.test(e.period)
        const repeat = i > 0 && items[i - 1].group === e.group
        const [from, to] = e.period.split(/\s[–-]\s/)
        return (
          <li key={e.key} className="tl__item">
            <div className="tl__rail">
              {repeat ? (
                <span className={`tl__dot${current ? ' tl__dot--current' : ''}`} aria-hidden="true" />
              ) : (
                <span className={`tl__node${current ? ' tl__node--current' : ''}`}>
                  {e.logo ? <img src={e.logo} alt={`${e.group} logo`} draggable={false} /> : e.glyph}
                </span>
              )}
              <div className="tl__when">
                <strong>{from}</strong>
                {to && <span>– {to}</span>}
              </div>
            </div>
            <div className="tl__card">
              <strong className="tl__title">{e.title}</strong>
              <p className="tl__org">{e.sub}</p>
              {e.points.length > 0 && (
                <ul className="about__list">
                  {e.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const experienceItems: TimelineEntry[] = about.experience.map((e) => ({
  key: `${e.company}-${e.client}-${e.period}`,
  group: e.company,
  logo: e.logo,
  glyph: e.company[0],
  title: e.role,
  sub: [e.company, e.client && `Client: ${e.client}`, e.location].filter(Boolean).join(' · '),
  period: e.period,
  points: e.points,
}))

const educationItems: TimelineEntry[] = about.education.map((e) => ({
  key: `${e.school}-${e.degree}`,
  group: e.school,
  logo: e.logo,
  glyph: '🎓',
  title: e.degree,
  sub: e.school,
  period: e.period,
  points: [],
}))

/** About app: fixed sidebar (identity + navigation) and a content pane that shows one view at a time. */
export default function AboutApp() {
  const { open } = useDesktop()
  const skills = Object.entries(about.skills)
  const [view, setView] = useState<ViewId>('welcome')
  // which half of the career view is on screen (drives the sidebar highlight)
  const [part, setPart] = useState<'experience' | 'education'>('experience')
  const main = useRef<HTMLElement>(null)

  const choose = (id: SectionId) => {
    if (id === 'experience' || id === 'education') {
      setView('experience')
      setPart(id)
      // wait for the view to render, then scroll the content pane
      requestAnimationFrame(() => {
        if (id === 'education') {
          document.getElementById('about-education')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        } else {
          main.current?.scrollTo({ top: 0, behavior: 'smooth' })
        }
      })
    } else {
      setView(id)
    }
  }

  // Scroll-spy: once the Education heading reaches the upper part of the pane, highlight it.
  useEffect(() => {
    if (view !== 'experience') return
    const root = main.current
    const target = document.getElementById('about-education')
    if (!root || !target || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      ([e]) => {
        const reached = e.isIntersecting || e.boundingClientRect.top < (e.rootBounds?.top ?? 0)
        setPart(reached ? 'education' : 'experience')
      },
      { root, rootMargin: '0px 0px -60% 0px' },
    )
    io.observe(target)
    return () => io.disconnect()
  }, [view])

  const isActive = (id: SectionId) => (view === 'experience' ? id === part : id === view)

  return (
    <div className="about">
      <aside className="about__side">
        <img className="about__photo" src={about.photo} alt={profile.name} draggable={false} />
        <h2 className="about__name">{profile.name}</h2>
        <p className="about__role">{profile.role}</p>

        <nav className="about__nav" aria-label="About sections">
          {SECTIONS.filter((s) => s.show()).map((s) => (
            <button
              key={s.id}
              onClick={() => choose(s.id)}
              aria-current={isActive(s.id) ? 'true' : undefined}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="about__cta">
          <button className="about__btn about__btn--primary" onClick={() => open('contact')}>
            Get in touch
          </button>
        </div>
      </aside>

      <article className="about__main" key={view} ref={main}>
        {view === 'welcome' && (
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
        )}

        {view === 'story' && about.story.length > 0 && (
          <section id="about-story" className="about__section">
            <h3>About me</h3>
            {about.story.map((p, i) => (
              <p key={i} className="about__lead">{p}</p>
            ))}
          </section>
        )}

        {view === 'focus' && about.focus.length > 0 && (
          <section id="about-focus" className="about__section">
            <h3>What I do</h3>
            <ul className="about__list">
              {about.focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        )}

        {view === 'experience' && (
          <>
            <section id="about-experience" className="about__section">
              <h3>Experience</h3>
              <Timeline items={experienceItems} />
            </section>
            <section id="about-education" className="about__section">
              <h3>Education</h3>
              <Timeline items={educationItems} />
            </section>
          </>
        )}

        {view === 'skills' && (
          <section id="about-skills" className="about__section">
            <h3>Skills</h3>
            {skills.length === 0 ? (
              <p className="about__empty">Details coming soon.</p>
            ) : (
              skills.map(([group, items]) => (
                <div key={group} className="about__skillgroup">
                  <h4>{group}</h4>
                  <ul className="about__chips">
                    {items.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        )}

        {view === 'projects' && (
          <section id="about-projects" className="about__section">
            <h3>Projects</h3>
            {about.projects.map((p) => (
              <div key={p.name} className="about__item">
                <div className="about__item-head">
                  <strong>{p.name}</strong>
                  {p.link && (
                    <a href={p.link} target="_blank" rel="noreferrer">View</a>
                  )}
                </div>
                <p className="about__org">{p.description}</p>
              </div>
            ))}
            {about.projects.length === 0 && <p className="about__empty">Featured projects coming soon.</p>}
            <button className="about__btn" onClick={() => open('projects')}>Open Projects</button>
          </section>
        )}

        {view === 'resume' && (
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
        )}
      </article>
    </div>
  )
}
