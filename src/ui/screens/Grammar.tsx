import { useEffect } from 'react'
import { buildLine } from '../../domain/route.ts'
import { Icon } from '../components/Icon.tsx'
import { Native } from '../components/Native.tsx'
import { PageHead } from '../components/layout.tsx'
import { RouteList, StationCode } from '../components/rail.tsx'
import { Japanese, Mixed, plainText } from '../components/text.tsx'
import { useSpeaking } from '../components/voice.tsx'
import { useApp } from '../context.ts'

export function Grammar() {
  const { cards, settings, course: { decks, lessons } } = useApp()
  const deck = decks.find((d) => d.id === 'phrases')!
  const { stations } = buildLine(deck, decks, cards, settings, false)
  const last = lessons.findIndex((l) => l.id === settings.lastLesson)
  return (
    <>
      <PageHead native="文法" title="Grammatica">
        {lessons.length} lezioni, nello stesso ordine in cui le frasi arrivano nello studio.
      </PageHead>
      {last >= 0 && (
        <a className="resume" data-line="phrases" href={`#lezione-${lessons[last]!.id}`}>
          <StationCode code={stations[last]!.code} line="phrases" />
          <span><small>Riprendi da dove eri</small><b>{lessons[last]!.title}</b></span>
          <Icon name="next" />
        </a>
      )}
      <RouteList
        line="phrases"
        stops={lessons.map((l, i) => {
          const s = stations[i]!
          return {
            href: `#lezione-${l.id}`, code: s.code, title: l.title, detail: l.goal, state: s.state,
            status: s.state === 'done' ? 'Frasi viste' : s.seen > 0 ? `${s.seen}/${s.items.length} frasi` : s.state === 'here' ? 'Prossima' : '',
          }
        })}
      />
    </>
  )
}

export function LessonScreen({ id }: { id: string }) {
  const { speaker, service, settings, course: { lessons, phrases } } = useApp()
  const speaking = useSpeaking()
  const index = lessons.findIndex((l) => l.id === id)
  const lesson = lessons[index]
  useEffect(() => {
    if (lesson && settings.lastLesson !== lesson.id) service.updateSettings({ lastLesson: lesson.id })
  }, [lesson])
  if (!lesson) return <><h1>Lezione non trovata</h1><a href="#grammatica">Torna alle lezioni</a></>
  const code = (i: number) => `F${String(i + 1).padStart(2, '0')}`
  const previous = lessons[index - 1]
  const next = lessons[index + 1]
  return (
    <article className="lesson" data-line="phrases">
      <a className="bar-action" href="#grammatica"><Icon name="back" />Tutte le lezioni</a>
      <header className="lesson-head">
        <StationCode code={code(index)} line="phrases" size="l" />
        <h1 tabIndex={-1}>{lesson.title}</h1>
        <p>{lesson.goal}</p>
      </header>
      {lesson.grammar.map((g, i) => (
        <section className="rule" key={g.title}>
          <p className="rule-label">Regola {i + 1}</p>
          <h2><Mixed>{g.title}</Mixed></h2>
          <p><Mixed>{g.text}</Mixed></p>
        </section>
      ))}
      <section className="sentences">
        <h2><Native>例文</Native> Esempi</h2>
        <ul>
          {phrases.filter((p) => p.lesson === id).map((p) => {
            const text = plainText(p.tokens)
            return (
              <li key={p.id}>
                <button type="button" className="spoken" data-active={speaking === text || undefined} onClick={() => speaker.speak(text)} aria-label={`Ascolta: ${text}`}>
                  <Japanese tokens={p.tokens} />
                  <Icon name={speaking === text ? 'playing' : 'speaker'} />
                </button>
                <p>{p.it}</p>
              </li>
            )
          })}
        </ul>
      </section>
      <nav className="pager" aria-label="Altre lezioni">
        {previous ? <a href={`#lezione-${previous.id}`}><small>Da {code(index - 1)}</small>{previous.title}</a> : <span />}
        {next ? <a href={`#lezione-${next.id}`}><small>Per {code(index + 1)}</small>{next.title}</a> : <a href="#grammatica"><small>Capolinea</small>Tutte le lezioni</a>}
      </nav>
    </article>
  )
}
