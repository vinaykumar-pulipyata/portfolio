/**
 * A word set letter by letter, each letter its own inline-block. The title screen sets "Vinay" and "Kumar" the same way, so when the title's
 * words fly to the hero's, the two are the same shapes at the same proportions (a word with no kerning on both sides).
 */
export default function Word({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={`w ${className}`} aria-hidden="true">
      {[...text].map((c, i) => (
        <span key={i} className="w__ch">
          {c}
        </span>
      ))}
    </span>
  )
}
