import { profile } from '../config/profile'
import type { AppId } from './apps'
import ContactApp from './ContactApp'
import AboutApp from './AboutApp'
import ProjectsList from './ProjectsList'

/** Placeholder bodies. Real content comes in later stages. */
export function AppContent({ id }: { id: AppId }) {
  if (id === 'terminal') {
    return (
      <pre className="term">
        {`${profile.name.split(' ')[0].toLowerCase()}@portfolio ~ % whoami\n${profile.name}\n${profile.name.split(' ')[0].toLowerCase()}@portfolio ~ % `}
        <span className="term__cursor">█</span>
      </pre>
    )
  }
  if (id === 'contact') return <ContactApp />
  if (id === 'about') return <AboutApp />
  if (id === 'projects') {
    return (
      <div className="projects-window">
        <ProjectsList />
      </div>
    )
  }
  return (
    <div className="placeholder">
      <h2>{id[0].toUpperCase() + id.slice(1)}</h2>
      <p>Content for this section is coming in a later stage.</p>
    </div>
  )
}
