import { lessons, phrases } from '../content/ja/index.ts'
import { useApp } from './context.ts'
import { Japanese, plainText } from './Japanese.tsx'

export function Grammar() {
  const { cards } = useApp()
  return (
    <div className="wrap page">
      <h1>Grammatica</h1>
      <p className="lead">{lessons.length} lezioni, nello stesso ordine in cui le frasi arrivano nello studio.</p>
      <ol className="rows">
        {lessons.map((l) => {
          const own = phrases.filter((p) => p.lesson === l.id)
          const seen = own.filter((p) => cards.has(p.id)).length
          return (
            <li key={l.id}>
              <a href={`#lezione-${l.id}`}>
                <b>{l.title}</b>
                <span>{l.goal}</span>
                {seen > 0 && <small>{seen === own.length ? 'Frasi tutte viste' : `Frasi viste: ${seen} su ${own.length}`}</small>}
              </a>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function LessonScreen({ id }: { id: string }) {
  const { speaker } = useApp()
  const index = lessons.findIndex((l) => l.id === id)
  const lesson = lessons[index]
  if (!lesson) return <div className="wrap page"><h1>Lezione non trovata</h1><a href="#grammatica">Torna alle lezioni</a></div>
  const next = lessons[index + 1]
  return (
    <div className="wrap page">
      <a className="link" href="#grammatica">Tutte le lezioni</a>
      <h1>{lesson.title}</h1>
      <p className="lead">{lesson.goal}</p>
      {lesson.grammar.map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          <p>{g.text}</p>
        </section>
      ))}
      <h2>Frasi</h2>
      <ul className="phrases">
        {phrases.filter((p) => p.lesson === id).map((p) => (
          <li key={p.id}>
            <button type="button" className="line-text" onClick={() => speaker.speak(plainText(p.tokens))} aria-label={`Ascolta: ${plainText(p.tokens)}`}>
              <Japanese tokens={p.tokens} />
            </button>
            <p>{p.it}</p>
          </li>
        ))}
      </ul>
      {next && <a className="secondary" href={`#lezione-${next.id}`}>Prossima: {next.title}</a>}
    </div>
  )
}
