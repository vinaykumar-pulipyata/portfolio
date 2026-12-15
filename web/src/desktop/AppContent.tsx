import type { AppId } from './apps'
import ContactApp from './ContactApp'
import AboutApp from './AboutApp'
import ResumeApp from './ResumeApp'
import TerminalApp from './TerminalApp'

/** The body of each window. */
export function AppContent({ id }: { id: AppId }) {
  switch (id) {
    case 'terminal':
      return <TerminalApp />
    case 'contact':
      return <ContactApp />
    case 'about':
      return <AboutApp />
    case 'resume':
      return <ResumeApp />
  }
}
