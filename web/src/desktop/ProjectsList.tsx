import { siGithub } from 'simple-icons'
import { about } from '../config/about'
import SkillButton from './SkillButton'

/** Project cards: heading, description, highlights, tech and a GitHub link. Used in About and the Projects window. */
export default function ProjectsList() {
  if (about.projects.length === 0) return <p className="about__empty">Featured projects coming soon.</p>

  return (
    <div className="projects">
      {about.projects.map((p) => (
        <article key={p.name} className="project">
          <h3 className="project__name">{p.name}</h3>
          <p className="project__tagline">{p.tagline}</p>
          <p className="project__desc">{p.description}</p>

          <ul className="about__list project__points">
            {p.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>

          <ul className="skills project__tech" aria-label="Technologies">
            {p.tech.map((t) => (
              <SkillButton key={t} name={t} />
            ))}
          </ul>

          <a className="project__link" href={p.github} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d={siGithub.path} />
            </svg>
            View on GitHub
          </a>
        </article>
      ))}
    </div>
  )
}
