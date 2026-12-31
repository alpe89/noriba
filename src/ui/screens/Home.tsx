import { useState } from 'react'
import { buildNetwork, neighbours, type Line, type Network } from '../../domain/route.ts'
import { DAY, planToday, startOfDay } from '../../domain/session.ts'
import type { DeckId } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { Native } from '../components/Native.tsx'
import { StationCode, StationTrack } from '../components/rail.tsx'
import { Display, Mixed } from '../components/text.tsx'
import { useApp } from '../context.ts'
import { firstName } from './Welcome.tsx'

export function Home() {
  const { cards, settings, persistent, account, course: { decks } } = useApp()
  // L'ora resta ferma finché la schermata è aperta: il tabellone non cambia sotto gli occhi.
  const [now] = useState(Date.now)
  const network = buildNetwork(decks, cards, settings)
  const plan = planToday(decks, cards, settings, now)
  const started = [...cards.values()].some((c) => c.lastReview >= startOfDay(now))
  const todo = plan.due.length + plan.fresh.length

  return (
    <div className="home">
      <div className="home-main">
        {account?.user && <p className="hello">Ciao, {firstName(account.user)}</p>}
        <StationSign network={network} />
        <section className="board" aria-labelledby="partenze">
          <header>
            <h2 id="partenze"><Native>発車</Native> Sessione di oggi</h2>
            {todo > 0 && <span>{todo} carte</span>}
          </header>
          {todo > 0 ? (
            <table>
              <thead>
                <tr><th scope="col">Linea</th><th scope="col">Ripassi</th><th scope="col">Nuove</th></tr>
              </thead>
              <tbody>
                {decks.map((d) => {
                  const due = plan.due.filter((i) => i.deck === d.id).length
                  const fresh = plan.fresh.filter((i) => i.deck === d.id).length
                  return due + fresh > 0 && (
                    <tr key={d.id}>
                      <th scope="row"><StationCode code={d.code} line={d.id} size="s" /> {d.name}</th>
                      <td data-zero={!due || undefined}>{due}</td>
                      <td data-zero={!fresh || undefined}>{fresh}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="board-empty"><Icon name="check" /> Per oggi non ci sono altre partenze.</p>
          )}
          <a className={todo > 0 ? 'primary' : 'secondary'} href="#studio">
            {todo === 0 ? 'Studia ancora' : started ? 'Riprendi la sessione' : 'Inizia la sessione'}
            <Icon name="next" />
          </a>
        </section>
        {!persistent && (
          <p className="notice">Questo browser non permette di salvare: i progressi si perdono chiudendo la pagina.</p>
        )}
        <Connections />
      </div>
      <RouteMap network={network} now={now} />
    </div>
  )
}

function StationSign({ network }: { network: Network }) {
  const { course } = useApp()
  const { current: line, finished } = network
  const { previous, next } = neighbours(network)
  const station = line.stations[line.at]!
  const { deck } = line
  return (
    <section className="sign" data-line={deck.id} aria-label="Dove sei">
      <div className="sign-line">
        <span>{course.script && 'Linea '}{deck.name} <Native>{deck.native}</Native></span>
        <span>{finished ? 'Capolinea' : `Stazione ${line.at + 1} di ${line.stations.length}`}</span>
      </div>
      <div className="sign-name">
        <StationCode code={station.code} line={deck.id} size="l" />
        <Display as="h1" max={92}>{finished ? '終点' : station.name}</Display>
        <p>{finished ? 'Hai visto tutte le carte del percorso' : station.label}</p>
      </div>
      <div className="sign-band" aria-hidden="true"><i /><b /><i data-ahead={!finished || undefined} /></div>
      <div className="sign-stops">
        <p>{previous ? <><small>Da {previous.code}</small><Native>{previous.name}</Native></> : <><small>Da</small>Partenza</>}</p>
        <p><strong>Sei qui</strong></p>
        <p>{next ? <><small>Per {next.code}</small><Native>{next.name}</Native></> : <><small>Per</small>{course.goal}</>}</p>
      </div>
    </section>
  )
}

/** Dialoghi, letture e scrittura non fanno parte della coda di carte: si prendono quando si vuole. */
function Connections() {
  const { settings, course: { dialogues, readings, script } } = useApp()
  const dialogue = dialogues.find((d) => !settings.doneDialogues.includes(d.id))
  const reading = readings.find((r) => !settings.readTexts.includes(r.id))
  const links = [
    {
      href: dialogue ? `#dialogo-${dialogue.id}` : '#parla', native: '会話', title: 'Parla',
      detail: dialogue?.title ?? 'Dialoghi tutti completati', done: settings.doneDialogues.length, total: dialogues.length,
    },
    {
      href: reading ? `#testo-${reading.id}` : '#leggi', native: '読解', title: 'Leggi',
      detail: reading?.title ?? 'Testi tutti letti', done: settings.readTexts.length, total: readings.length,
    },
    script
      ? { href: '#scrittura', native: '書取', title: 'Scrivi', detail: 'Kana, kanji e parole a mano' }
      : { href: '#ascolto', native: '聴解', title: 'Ascolta', detail: 'Riconosci le parole a orecchio' },
  ]
  return (
    <section className="connections" aria-labelledby="coincidenze">
      <h2 id="coincidenze"><Native>乗換</Native> Coincidenze</h2>
      <ul>
        {links.map((l) => (
          <li key={l.title}>
            <a href={l.href}>
              <Native hidden>{l.native}</Native>
              <span><b>{l.title}</b><span>{l.detail}</span></span>
              {l.total === undefined
                ? <span />
                : <span className="count" aria-label={`${l.done} completati su ${l.total}`}>{l.done}<span>/{l.total}</span></span>}
              <Icon name="next" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function RouteMap({ network, now }: { network: Network; now: number }) {
  const { cards, settings, service, course } = useApp()
  const { decks } = course
  const remaining = decks
    .filter((d) => !settings.knownDecks.includes(d.id))
    .reduce((n, d) => n + d.items.filter((i) => !cards.has(i.id)).length, 0)
  const arrival = new Date(now + Math.ceil(remaining / settings.newPerDay) * DAY)
  const toggleKnown = (id: DeckId) =>
    service.updateSettings({
      knownDecks: settings.knownDecks.includes(id)
        ? settings.knownDecks.filter((d) => d !== id)
        : [...settings.knownDecks, id],
    })
  return (
    <section className="map" aria-labelledby="mappa">
      <h2 id="mappa"><Native>路線図</Native> Verso il {course.goal}</h2>
      <ol className="map-main">
        {network.main.map((l) => <MapLine key={l.deck.id} line={l} onToggle={toggleKnown} />)}
        {course.upcoming?.length ? (
          <li className="map-end">
            <span className="map-terminal" aria-hidden="true" />
            <p><b>{course.upcoming.join(', ')}</b> <span>in preparazione</span></p>
          </li>
        ) : <li className="map-end" data-reached={network.finished || undefined}>
          <span className="map-terminal" aria-hidden="true" />
          <p><b>{course.goal}</b> <Native>終点</Native></p>
        </li>}
      </ol>
      <h3>In parallelo, dal primo giorno</h3>
      <ol><MapLine line={network.phrases} onToggle={toggleKnown} /></ol>
      {remaining > 0 && (
        <p className="note">
          Con {settings.newPerDay} carte nuove al giorno le vedi tutte entro il{' '}
          {arrival.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}. Dialoghi, letture
          e ascolto sono in più.
        </p>
      )}
    </section>
  )
}

function MapLine({ line, onToggle }: { line: Line; onToggle: (id: DeckId) => void }) {
  const { course: { decks } } = useApp()
  const { deck, status, progress, stations } = line
  const required = [...new Set(deck.items.flatMap((i) => i.requires))]
  const missing = decks.filter((d) => required.includes(d.id)).map((d) => d.name).join(' e ')
  const label = {
    known: <><Icon name="check" />Già nota</>,
    completed: <><Icon name="check" />Completata</>,
    current: 'Sei qui',
    available: 'Aperta',
    locked: <><Icon name="lock" />Dopo {missing}</>,
  }[status]
  const done = stations.filter((s) => s.state === 'done').length
  return (
    <li className="map-line" data-line={deck.id} data-status={status}>
      <StationCode code={deck.code} line={deck.id} />
      <div>
        <p className="map-title">
          <b>{deck.name}</b> <Native>{deck.native}</Native>
          <span className="status">{label}</span>
        </p>
        <StationTrack stations={stations} line={deck.id} label={`${done} stazioni completate su ${stations.length}`} />
        {status !== 'known' && (
          <p className="map-numbers">
            <span><b>{progress.seen}</b>/{progress.total} viste</span>
            <span><b>{progress.solid}</b> consolidate</span>
          </p>
        )}
        {deck.id === 'phrases' && status !== 'completed' && (
          <p className="map-next"><Mixed>{`Prossima lezione: ${stations[line.at]!.label}`}</Mixed></p>
        )}
        {/^[abc]\d$/.test(deck.id) && status !== 'completed' && (
          <button type="button" className="link" onClick={() => onToggle(deck.id)}>
            {status === 'known' ? `Rimetti le parole di livello ${deck.code} tra le carte` : `So già le parole di livello ${deck.code}`}
          </button>
        )}
        {(deck.id === 'hiragana' || deck.id === 'katakana') && status !== 'completed' && (
          <button type="button" className="link" onClick={() => onToggle(deck.id)}>
            {status === 'known' ? `Rimetti ${deck.name} tra le carte` : `So già gli ${deck.name.toLowerCase()}`.replace('gli katakana', 'i katakana')}
          </button>
        )}
      </div>
    </li>
  )
}
