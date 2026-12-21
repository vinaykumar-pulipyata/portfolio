import { about } from '../../config/about'

/** What I do: the skills as sentences of large type, grouped. No bars, no percentages. */
export default function Craft() {
  return (
    <section className="craft" id="craft" data-theme="light" aria-labelledby="craft-h">
      <div className="craft__side">
        <p className="label rv">What I do</p>
        <h2 className="rv" id="craft-h">
          Reliable systems,
          <br />
          behind the scenes.
        </h2>
      </div>
      <dl className="craft__list">
        {Object.entries(about.skills).map(([group, names]) => (
          <div key={group} className="rv">
            <dt>{group}</dt>
            <dd>
              {names.map((n, i) => (
                <span key={n}>
                  {n}
                  {i < names.length - 1 ? <i aria-hidden="true"> / </i> : null}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
