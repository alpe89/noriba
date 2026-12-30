import { useEffect, useState } from 'react'
import { loadStrokes } from '../../content/ja/script.ts'

/** Disegna il carattere un tratto alla volta, nell'ordine giusto. Un tocco lo ripete. */
export function StrokeOrder({ char }: { char: string }) {
  const [run, setRun] = useState(0)
  const [strokes, setStrokes] = useState<string[]>([])
  useEffect(() => {
    loadStrokes().then((all) => setStrokes(all[char] ?? []), () => {})
  }, [char])
  const count = `${strokes.length} ${strokes.length === 1 ? 'tratto' : 'tratti'}`
  return (
    <h1 className="strokes">
      <button type="button" onClick={() => setRun(run + 1)} aria-label={`${char}, ${count}. Ripeti il disegno`}>
        <svg viewBox="0 0 109 109" key={run} aria-hidden="true">
          <path className="guide" d="M54.5 4V105M4 54.5H105" />
          {strokes.map((d, i) => <path key={`g${i}`} className="ghost" d={d} />)}
          {strokes.map((d, i) => (
            <path key={i} className="ink" d={d} pathLength={1} style={{ animationDelay: `${0.15 + i * 0.5}s` }} />
          ))}
        </svg>
        <span>{count}</span>
      </button>
    </h1>
  )
}
