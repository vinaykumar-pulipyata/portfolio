import { useState } from 'react'
import type { AppDef } from './apps'

/** Image icon from /public/icons, falling back to the emoji tile if the file is missing. */
export default function DockIcon({ app }: { app: Pick<AppDef, 'icon' | 'glyph' | 'tile'> }) {
  const [broken, setBroken] = useState(false)
  if (broken) {
    return (
      <span className="dock__tile" style={{ background: app.tile }}>
        {app.glyph}
      </span>
    )
  }
  return (
    <img
      className="dock__img"
      src={app.icon}
      alt=""
      draggable={false}
      onError={() => setBroken(true)}
    />
  )
}
