/**
 * While shutting down: a transparent layer blocks clicks, and one small dialog shows a thank-you
 * message with "Shutting down in N seconds" underneath (the number changes inline).
 */
export default function ShutdownOverlay({ phase, count }: { phase: 'closing' | 'countdown'; count: number }) {
  return (
    <div className="shutdown" aria-live="assertive">
      {phase === 'countdown' && (
        <div className="shutdown__dialog" role="alertdialog" aria-label="Shut Down">
          <div className="shutdown__bar">Shut Down</div>
          <div className="shutdown__body shutdown__body--stack">
            <p className="shutdown__thanks">
              <span className="shutdown__wave" aria-hidden="true">
                👋
              </span>
              Thank you for taking the time to explore my portfolio.
            </p>
            <p className="shutdown__line">
              <span className="shutdown__spinner" aria-hidden="true" />
              <span>
                Shutting down in{' '}
                <strong className="shutdown__num" key={count}>
                  {count}
                </strong>{' '}
                {count === 1 ? 'second' : 'seconds'}…
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
