import { useEffect, useRef, useState } from 'react'
import { about, companyAccent, companyTheme, companyWordmark } from '../../config/about'
import Badge, { type BadgeData } from './Badge'
import { ScrollTrigger } from '../scroll'

const ICONS = {
  place: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', // a map pin
}
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="stop__icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

/** One stop on the trail: a job (the newest first, as in the data), and then the degree. */
interface Stop {
  key: string
  badge?: BadgeData // what the ID card shows while this stop is in view 
  head: { role: string; project?: string; place?: string; period: string } // the heading of a job: designation, then project, place and dates
  newCompany?: boolean // the first stop of a company: a line is drawn over it
  points: string[]
}
/** The whole time at a company: from when the oldest of its jobs began to when the newest ended (the data is newest first). */
const span = (company: string) => {
  const jobs = about.experience.filter((x) => x.company === company)
  return `${jobs[jobs.length - 1].period.split(/\s[–-]\s/)[0]} – ${jobs[0].period.split(/\s[–-]\s/)[1]}`
}
const stops: Stop[] = [
  ...about.experience.map((x, i, all) => {
    const prev = all[i - 1]
    const sameCompany = prev?.company === x.company // a company is named once, over its run of jobs
    return {
      key: `${x.company}-${x.period}`,
      badge: { id: x.company, company: x.company, logo: x.logo, accent: companyAccent[x.company] ?? '#555', theme: companyTheme[x.company], wordmark: companyWordmark[x.company], period: span(x.company) },
      newCompany: i > 0 && !sameCompany,
      head: { role: sameCompany ? (prev.role === x.role ? '' : x.role) : `${x.company} - ${x.role}`, // the company and the designation, over its first stop; not repeated over the others
         project: x.client, place: x.location, period: x.period },
      points: x.points,
    }
  }),
  ...about.education.map((e) => ({ key: e.school, newCompany: true, head: { role: e.degree, project: e.school, period: e.period }, points: [] as string[] })),
]

/** One list: the whole career runs down one column, with one ID card (and its holder) beside it. */
const groups: Stop[][] = [stops]

/**
 * The stops in a column on the right, and one ID card on the left (Badge.tsx): its reel is hung at the top, level with the first stop, and the cord brings the card down as the
 * page is scrolled. The card shows whichever company's stop is across the middle of the window, and changes into the next company's card as the stops go by.
 */
function Group({ list }: { list: Stop[] }) {
  const el = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState(list[0].key)
  const [inView, setInView] = useState(false)
  const active = list.find((x) => x.key === activeId)?.badge ?? list[0].badge // the degree has no card

  useEffect(() => {
    const box = el.current
    const site = box?.closest<HTMLElement>('.site')
    if (!box || !site) return
    const tops = [...box.querySelectorAll<HTMLElement>('.stop[data-badge]')].map((li) =>
      ScrollTrigger.create({ scroller: site, trigger: li, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => self.isActive && setActiveId(li.dataset.badge!) }),
    )
    const whole = ScrollTrigger.create({ scroller: site, trigger: box, start: 'top 95%', end: 'bottom top', onToggle: (self) => setInView(self.isActive) })
    return () => {
      tops.forEach((t) => t.kill())
      whole.kill()
    }
  }, [])

  return (
    <div className="trail" ref={el}>
      {active ? (
        <div className="trail__badge">
          <Badge target={active} inView={inView} />
        </div>
      ) : (
        <div />
      )}
      <ol className="stops">
        {list.map((x) => (
          <li key={x.key} data-badge={x.badge ? x.key : undefined} className={`stop rv${x.newCompany ? ' stop--new' : ''}`}>
            {x.head.role && <h3 className="stop__role">{x.head.role}</h3>}
            <div className="stop__meta">
              {x.head.project && <h4 className="stop__project">{x.head.project}</h4>}
              {x.head.place && (
                <span className="stop__loc">
                  <Icon name="place" />
                  {x.head.place}
                </span>
              )}
              <span className="stop__period">{x.head.period}</span>
            </div>
            {x.points.length > 0 && (
              <ul>
                {x.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function Journey() {
  return (
    <section className="journey" id="journey" data-theme="light" aria-labelledby="journey-h">
      <header className="journey__head">
        <h2 className="rv" id="journey-h">
          Experience
        </h2>
      </header>
      {groups.map((g) => (
        <Group key={g[0].key} list={g} />
      ))}
    </section>
  )
}
