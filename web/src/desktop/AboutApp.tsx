import { useEffect, useMemo, useRef, useState } from 'react'
import { about } from '../config/about'
import { profile } from '../config/profile'
import { useDesktop } from './DesktopContext'
import ProjectsList from './ProjectsList'
import SkillButton from './SkillButton'
import { useOnLaptopScreen } from './ViewportContext'

const SECTIONS = [
  { id: 'welcome', label: 'Welcome', show: () => true },
  { id: 'story', label: 'About me', show: () => about.story.length > 0 },
  { id: 'focus', label: 'What I do', show: () => about.focus.length > 0 },
  { id: 'experience', label: 'Experience', show: () => true },
  { id: 'skills', label: 'Skills', show: () => true },
  { id: 'projects', label: 'Projects', show: () => true },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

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

  // Scroll colour: a line fills down the timeline as you read, shifting from blue through purple
  // and pink to orange. Entries you have scrolled past take their own colour from the line.
  useEffect(() => {
    const ol = list.current
    const scroller = ol?.closest<HTMLElement>('.about__main')
    if (!ol || !scroller) return
    const rows = Array.from(ol.querySelectorAll<HTMLElement>('.tl__item'))
    const START = 215 // blue
    const SPAN = 175 // ...through purple and pink to orange
    const TRAIL = 150 // px of coloured line kept behind the reading point; the rest above it is rolled away
    const hueAt = (f: number) => (START + SPAN * f) % 360
    let raf = 0

    // The pipe runs from the first entry's node to the last one's (nothing below it), and the
    // colour range is spread over exactly that length. Measured again whenever the list resizes.
    const centres: number[] = []
    let top = 0 // y of the first node's centre, px from the top of the list
    let len = 0 // pipe length: first node centre to last node centre
    const paintRows = () => {
      rows.forEach((li, i) => {
        const node = li.querySelector<HTMLElement>('.tl__node, .tl__dot')
        // Row position in the list, plus the node's offset inside its row. Measuring the node
        // with bounding boxes inside the row is unaffected by the row's fade-up transform
        // (offsetTop would be measured from the wrong ancestor while that transform is applied).
        const k = li.offsetHeight ? li.getBoundingClientRect().height / li.offsetHeight : 1 // how much the page is scaled on screen (1 full screen)
        const inRow = node
          ? (node.getBoundingClientRect().top - li.getBoundingClientRect().top + node.getBoundingClientRect().height / 2) / k
          : 30
        centres[i] = li.offsetTop + inRow
      })
      top = centres[0] ?? 0
      len = Math.max(0, (centres[centres.length - 1] ?? 0) - top)
      if (rows.length > 1 && len < 4) {
        // measurement failed (e.g. list not laid out yet): fall back to the full-height pipe
        // rather than drawing no pipe at all
        ol.style.removeProperty('--tl-top')
        ol.style.removeProperty('--tl-len')
      } else {
        ol.style.setProperty('--tl-top', `${top}px`)
        ol.style.setProperty('--tl-len', `${len}px`)
      }
      rows.forEach((li, i) => {
        const f = len ? Math.min(1, Math.max(0, (centres[i] - top) / len)) : 0
        const hue = hueAt(f)
        li.style.setProperty('--c', `hsl(${hue} 85% 55%)`)
        li.style.setProperty('--c-glow', `hsl(${hue} 85% 55% / 0.4)`)
      })
    }

    const update = () => {
      raf = 0
      const s = scroller.getBoundingClientRect()
      const o = ol.getBoundingClientRect()
      const half = scroller.clientHeight * 0.5
      const maxScroll = scroller.scrollHeight - scroller.clientHeight
      const last = centres[centres.length - 1] ?? 0

      // Reading line, in list coordinates: half-way down the pane. Half-way alone can never reach
      // the last entries (the last card and bottom padding sit below them even when scrolled to
      // the end), so the line speeds up with scroll progress and lands exactly on the last
      // entry at the bottom. If nothing scrolls, everything counts as read.
      const k = scroller.offsetHeight ? s.height / scroller.offsetHeight : 1 // how much the page is scaled on screen (1 full screen)
      const base = (s.top - o.top) / k + half
      const olTopInContent = (o.top - s.top) / k + scroller.scrollTop
      const yAtEnd = maxScroll + half - olTopInContent // where the plain half-way line ends up
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / maxScroll)) : 1
      const y = Math.min(
        ol.offsetHeight,
        Math.max(0, maxScroll > 0 ? base + progress * Math.max(0, last - yAtEnd) : last),
      )

      const p = len ? Math.min(1, Math.max(0, (y - top) / len)) : 0 // how far along the pipe
      ol.style.setProperty('--tl-p', (p * 100).toFixed(2))
      ol.style.setProperty('--tl-hue', hueAt(p).toFixed(1))
      // Roll-up: the read part of the line is rolled away from the top, leaving only a short trail behind
      // the reading point. Scrolling back up unrolls it.
      const trail = len ? Math.min(100, (TRAIL / len) * 100) : 100
      ol.style.setProperty('--tl-roll', Math.max(0, p * 100 - trail).toFixed(2))
      rows.forEach((li, i) => li.classList.toggle('tl__item--passed', centres[i] <= y + 0.5))
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }

    paintRows()
    update()
    scroller.addEventListener('scroll', schedule, { passive: true })
    const ro = new ResizeObserver(() => {
      paintRows()
      schedule()
    })
    ro.observe(ol)
    ro.observe(scroller)
    return () => {
      scroller.removeEventListener('scroll', schedule)
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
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
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []) // the animated picture would play on its own, so the still one is used
  const onLaptop = useOnLaptopScreen() // the animated picture is only worth its 900 KB on the laptop's screen; a full-screen page shows a still
  const { open } = useDesktop()
  const skills = Object.entries(about.skills)
  const [view, setView] = useState<SectionId>('welcome')

  return (
    <div className="about">
      <aside className="about__side">
        <img className="about__photo" src={onLaptop && !reduced ? about.photo : about.photoStill} alt={profile.name} width={240} height={240} draggable={false} />
        <h1 className="about__name">{profile.name}</h1>
        <p className="about__role">{profile.role}</p>

        <nav className="about__nav" aria-label="About sections">
          {SECTIONS.filter((s) => s.show()).map((s) => (
            <button
              key={s.id}
              onClick={() => setView(s.id)}
              aria-current={view === s.id ? 'true' : undefined}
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

      <article className="about__main" key={view}>
        {view === 'welcome' && (
          <section id="about-welcome" className="about__section">
            <h2 className="about__welcome">Welcome</h2>
            <p className="about__hello">I’m {profile.name}</p>

            {about.intro.map((p, i) => (
              <p key={i} className="about__lead">{p}</p>
            ))}

            <section id="about-resume" className="about__resume">
              <div className="about__resume-icon" aria-hidden="true">📄</div>
              <div>
                <h2>Looking for my resume?</h2>
                <button className="about__link" onClick={() => open('resume')}>
                  Click here to view it
                </button>
              </div>
            </section>

            <h2 className="about__aboutme">About me</h2>

            <section className="about__origin" aria-labelledby="about-origin-title">
              <div className="about__origin-text">
                <h2 id="about-origin-title" className="about__eyebrow">{about.origin.eyebrow}</h2>
                {about.origin.story.map((p, i) => (
                  <p key={i} className="about__lead">{p}</p>
                ))}
              </div>
              <figure className="about__figure">
                <img src={about.origin.image} alt={about.origin.imageAlt} width={1000} height={558} loading="lazy" decoding="async" draggable={false} />
              </figure>
            </section>

            {about.chapters.map((c) => (
              <section key={c.eyebrow} className="about__chapter">
                <h2 className="about__eyebrow">{c.eyebrow}</h2>
                {c.paragraphs.map((p, i) => (
                  <p key={i} className="about__lead">{p}</p>
                ))}
              </section>
            ))}

            <section className="about__chapter">
              <h2 className="about__eyebrow">{about.beyond.eyebrow}</h2>
              <p className="about__lead">{about.beyond.intro}</p>
              {about.beyond.topics.map((t) => (
                <article key={t.title} className={`about__topic about__topic--${t.side}`}>
                  <div className="about__topic-text">
                    <h3 className="about__topic-title">
                      {t.title}
                      <span className="about__topic-sub">{t.subtitle}</span>
                    </h3>
                    {t.paragraphs.map((p, i) => (
                      <p key={i} className="about__lead">{p}</p>
                    ))}
                  </div>
                  <div className="about__gallery" style={{ gridTemplateColumns: `repeat(${t.images.length}, minmax(0, 1fr))` }}>
                    {t.images.map((im) => (
                      <img key={im.src} src={im.src} alt={im.alt} width={im.w} height={im.h} style={{ objectPosition: im.pos }} loading="lazy" decoding="async" draggable={false} />
                    ))}
                  </div>
                </article>
              ))}
            </section>

            <section className="about__chapter">
              <h2 className="about__eyebrow">{about.next.eyebrow}</h2>
              {about.next.paragraphs.map((p, i) => (
                <p key={i} className="about__lead">{p}</p>
              ))}
              <p className="about__closing">{about.next.closing}</p>
            </section>

            <p className="about__lead">
              Thanks for taking the time to explore my portfolio. Whether you have a project in mind, a question, or simply want to connect, I'd be happy to hear from you.
            </p>
            <div className="about__reach">
              <button className="about__btn about__btn--primary" onClick={() => open('contact')}>
                Contact
              </button>
            </div>
          </section>
        )}

        {view === 'story' && about.story.length > 0 && (
          <section id="about-story" className="about__section">
            <h2 className="about__title">About me</h2>
            {about.story.map((p, i) => (
              <p key={i} className="about__lead">{p}</p>
            ))}
          </section>
        )}

        {view === 'focus' && about.focus.length > 0 && (
          <section id="about-focus" className="about__section">
            <h2 className="about__title">What I do</h2>
            <ul className="about__list">
              {about.focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        )}

        {view === 'experience' && (
          <section id="about-experience" className="about__section">
            <h2 className="about__title">Experience</h2>
            <Timeline items={[...experienceItems, ...educationItems]} />
          </section>
        )}

        {view === 'skills' && (
          <section id="about-skills" className="about__section">
            <h2 className="about__title">Skills</h2>
            {skills.length === 0 ? (
              <p className="about__empty">Details coming soon.</p>
            ) : (
              skills.map(([group, items]) => (
                <div key={group} className="about__skillgroup">
                  <h3 className="about__groupname">{group}</h3>
                  <ul className="skills">
                    {items.map((name) => (
                      <SkillButton key={name} name={name} />
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        )}

        {view === 'projects' && (
          <section id="about-projects" className="about__section">
            <h2 className="about__title">Projects</h2>
            <ProjectsList />
          </section>
        )}
      </article>
    </div>
  )
}
