import type { AppId } from './apps'
import ContactApp from './ContactApp'
import AboutApp from './AboutApp'
import ProjectsList from './ProjectsList'
import TerminalApp from './TerminalApp'

/** Placeholder bodies. Real content comes in later stages. */
export function AppContent({ id }: { id: AppId }) {
  if (id === 'terminal') return <TerminalApp />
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
