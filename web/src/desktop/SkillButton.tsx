import type { CSSProperties } from 'react'
import { skillIcon } from '../config/skillIcons'
import './skills.css'

/** A skill/tech name with its icon, as a button-style pill that glows in its brand colour on hover. */
export default function SkillButton({ name }: { name: string }) {
  const icon = skillIcon(name)
  return (
    <li
      className="skill"
      style={{ '--c': icon.color, '--glow': `${icon.color}66` } as CSSProperties}
    >
      <span className="skill__icon" aria-hidden="true">
        {icon.path ? (
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d={icon.path} />
          </svg>
        ) : (
          <span className="skill__badge">{icon.text}</span>
        )}
      </span>
      {name}
    </li>
  )
}
