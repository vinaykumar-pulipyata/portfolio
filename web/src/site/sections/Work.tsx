import { about } from '../../config/about'
import { GITHUB_PATH } from '../brandIcons'

/** Projects: each project as a case study in type: its name, what it is, the points that make it, and what it is made with. */
export default function Work() {
  if (about.projects.length === 0) return null
  return (
    <section className="work" id="work" data-theme="dark" aria-labelledby="work-h">
      <h2 className="work__title rv" id="work-h">
        Projects
      </h2>
      {about.projects.map((p, i) => (
        <article key={p.name} className="case">
          <p className="case__no rv" aria-hidden="true">
            {String(i + 1).padStart(2, '0')}
          </p>
          <div className="case__main">
            <h3 className="rv">{p.name}</h3>
            <p className="case__tag rv">{p.tagline}</p>
            <p className="case__desc rv">{p.description}</p>
            <a className="btn btn--light rv" href={p.github} target="_blank" rel="noreferrer">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d={GITHUB_PATH} />
              </svg>
              View on GitHub
            </a>
          </div>
          <ol className="case__points">
            {p.highlights.map((h) => (
              <li key={h} className="rv">
                {h}
              </li>
            ))}
          </ol>
          <p className="case__tech rv" aria-label="Made with">
            {p.tech.join(' · ')}
          </p>
        </article>
      ))}
    </section>
  )
}
