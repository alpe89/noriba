import { useState } from 'react'
import { strokesOf } from '../content/ja/index.ts'

/** Disegna il carattere un tratto alla volta, nell'ordine giusto. Un tocco lo ripete. */
export function Strokes({ char }: { char: string }) {
  const [run, setRun] = useState(0)
  const strokes = strokesOf(char)
  if (!strokes) return null
  const count = `${strokes.length} ${strokes.length === 1 ? 'tratto' : 'tratti'}`
  return (
    <button type="button" className="strokes" onClick={() => setRun(run + 1)} aria-label={`Ripeti l'ordine dei tratti, ${count}`}>
      <svg viewBox="0 0 109 109" key={`${char}${run}`} aria-hidden="true">
        <path className="guide" d="M54.5 4V105M4 54.5H105" />
        {strokes.map((d, i) => <path key={`g${i}`} className="ghost" d={d} />)}
        {strokes.map((d, i) => (
          <path key={i} className="ink" d={d} pathLength={1} style={{ animationDelay: `${0.25 + i * 0.5}s` }} />
        ))}
      </svg>
      <small>{count}, tocca per ripetere</small>
    </button>
  )
}
