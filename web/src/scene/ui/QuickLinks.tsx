import { about } from '../../config/about'
import { profile } from '../../config/profile'
import './hint.css'

/**
 * Plain links that are there from the first second, for a visitor who came for the resume or an address and not for the room:
 * the resume PDF, an email, and (while the camera is walking) a way to skip the walk.
 */
export default function QuickLinks({ walking, onSkipWalk }: { walking: boolean; onSkipWalk: () => void }) {
  return (
    <nav className="quick" aria-label="Quick links">
      {about.resumeUrl && (
        <a href={about.resumeUrl} target="_blank" rel="noreferrer">
          Resume (PDF)
        </a>
      )}
      {profile.email && <a href={`mailto:${profile.email}`}>Email</a>}
      {walking && (
        <button type="button" onClick={onSkipWalk}>
          Skip the walk
        </button>
      )}
    </nav>
  )
}
