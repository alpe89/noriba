import { decks } from '../content/ja/index.ts'
import { DAY, deckProgress, isDeckCovered, planToday } from '../domain/session.ts'
import { useApp } from './context.ts'
import { Sign } from './Sign.tsx'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function Home() {
  const { cards, settings, service, persistent } = useApp()
  const now = Date.now()
  const { due, fresh } = planToday(decks, cards, settings, now)
  const covered = decks.map((d) => isDeckCovered(d, cards, settings))
  const at = Math.max(0, covered.indexOf(false))
  const here = decks[at]!
  const remaining = decks
    .filter((d) => !settings.knownDecks.includes(d.id))
    .reduce((n, d) => n + d.items.filter((i) => !cards.has(i.id)).length, 0)
  const todo = due.length + fresh.length
  const arrival = new Date(now + Math.ceil(remaining / settings.newPerDay) * DAY)

  const toggleKnown = (id: (typeof decks)[number]['id']) =>
    service.updateSettings({
      knownDecks: settings.knownDecks.includes(id)
        ? settings.knownDecks.filter((d) => d !== id)
        : [...settings.knownDecks, id],
    })

  return (
    <>
      <Sign
        deck={here.id}
        left={at > 0 ? decks[at - 1]!.name : 'Partenza'}
        right={decks[at + 1]?.name ?? 'JLPT N5'}
      >
        <h1 lang="ja">{here.native}</h1>
        <p>{here.name}</p>
      </Sign>

      <div className="wrap">
        <div className="today">
          <p>
            {todo > 0
              ? <><b>{plural(due.length, 'ripasso', 'ripassi')}</b> e <b>{plural(fresh.length, 'carta nuova', 'carte nuove')}</b></>
              : 'Per oggi hai finito.'}
          </p>
          <a className="primary" href="#studio">{todo > 0 ? 'Studia' : 'Studia ancora'}</a>
        </div>

        {!persistent && (
          <p className="warn">Questo browser non permette di salvare: i progressi si perdono chiudendo la pagina.</p>
        )}

        <h2>La linea per l'N5</h2>
        <ol className="line">
          {decks.map((d) => {
            const p = deckProgress(d, cards)
            const known = settings.knownDecks.includes(d.id)
            return (
              <li key={d.id} data-line={d.id} data-here={d === here || undefined}>
                <div className="stop">
                  <strong>{d.name}</strong>
                  <span>{known ? 'già nota' : `${p.seen} viste su ${p.total}, ${p.solid} consolidate`}</span>
                </div>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: known ? '100%' : `${(p.seen / p.total) * 100}%` }} />
                  <b style={{ width: known ? '100%' : `${(p.solid / p.total) * 100}%` }} />
                </div>
                {(d.id === 'hiragana' || d.id === 'katakana') && (
                  <button type="button" className="link" onClick={() => toggleKnown(d.id)}>
                    {known ? 'Rimetti tra le carte da studiare' : 'Li so già, salta'}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        {remaining > 0 && (
          <p className="note">
            Con {settings.newPerDay} carte nuove al giorno le vedi tutte entro il{' '}
            {arrival.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}.
            Mancano ancora grammatica e lettura, che all'esame pesano: per ora studiale a parte.
          </p>
        )}
      </div>
    </>
  )
}
