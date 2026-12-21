import { about } from '../../config/about'

/** My world: a dark section. The rest of the life: a line of introduction, then travelling and photography. */
export default function World() {
  return (
    <section className="world" id="world" data-theme="dark" aria-label="My world">
      <p className="world__intro rv">{about.beyond.intro}</p>

      {about.beyond.topics.map((t, i) => (
        <article key={t.title} className={`topic topic--${i % 2 ? 'b' : 'a'}`}>
          <div className="topic__text">
            <h2 className="rv">{t.title}</h2>
            <p className="topic__sub rv">{t.subtitle}</p>
            {t.paragraphs.map((p) => (
              <p key={p} className="rv">
                {p}
              </p>
            ))}
          </div>
          <div className="topic__photos">
            {t.images.map((im, k) => (
              <figure key={im.src} className="rv-img" style={{ aspectRatio: `${im.w} / ${im.h}`, transitionDelay: `${k * 120}ms` }}>
                <img src={im.src} width={im.w} height={im.h} alt={im.alt} loading="lazy" decoding="async" style={{ objectPosition: im.pos }} />
              </figure>
            ))}
          </div>
        </article>
      ))}
    </section>
  )
}
