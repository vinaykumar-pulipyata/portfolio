import { about } from '../../config/about'
import SkillButton from '../../desktop/SkillButton'

/** Skills: each group named in small capitals, its skills as icon pills (the same ones as in the About window). No bars, no percentages. */
export default function Craft() {
  return (
    <section className="craft" id="craft" data-theme="light" aria-labelledby="craft-h">
      <div className="craft__side">
        <h2 className="rv" id="craft-h">
          Skills
        </h2>
      </div>
      <div className="craft__list">
        {Object.entries(about.skills).map(([group, names]) => (
          <div key={group} className="craft__group rv">
            <h3>{group}</h3>
            <ul className="skills">
              {names.map((n) => (
                <SkillButton key={n} name={n} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
