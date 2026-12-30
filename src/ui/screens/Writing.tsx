import { useEffect, useState } from 'react'
import { loadStrokes } from '../../content/ja/script.ts'
import { stationCode } from '../../domain/route.ts'
import { reinsert, type Cards } from '../../domain/session.ts'
import type { Deck, DeckId, StudyItem } from '../../domain/types.ts'
import { pickWriting } from '../../domain/writing.ts'
import { Icon } from '../components/Icon.tsx'
import { Focus, PageHead } from '../components/layout.tsx'
import { StationCode } from '../components/rail.tsx'
import { AudioButton } from '../components/voice.tsx'
import { WritingPad } from '../components/WritingPad.tsx'
import { useApp } from '../context.ts'

const ROUND = 6
const linesOf = (decks: Deck[]) => decks.filter((d) => d.id !== 'phrases')
const NOUN: Partial<Record<DeckId, string>> = { vocab: 'parole', kanji: 'kanji' }

/** Quello che si scrive: il carattere, o la parola in kana. */
const textOf = (i: StudyItem) =>
  i.kind === 'vocab' ? i.reading.split('・')[0]!.replace('～', '') : i.kind === 'phrase' ? '' : i.char

/** Si scrive ciò che si è già visto; all'inizio, la prima stazione della linea. */
function poolOf(deck: Deck, cards: Cards) {
  const seen = deck.items.filter((i) => cards.has(i.id))
  return seen.length >= ROUND ? { items: seen, seen: true } : { items: deck.stations[0]!.items, seen: false }
}

export function Writing() {
  const { cards, settings, course } = useApp()
  const lines = linesOf(course.decks)
  return (
    <>
      <PageHead native="書取" title="Scrittura">
        Scrivi con il dito, la penna o il mouse. Noriba controlla forma, ordine e verso di ogni tratto.
      </PageHead>
      <ul className="line-list">
        {lines.map((d) => {
          const { items, seen } = poolOf(d, cards)
          const done = items.filter((i) => settings.written.includes(i.id)).length
          return (
            <li key={d.id}>
              <a href={`#scrittura-${d.id}`}>
                <StationCode code={d.code} line={d.id} />
                <span>
                  <b>{d.id === 'vocab' ? 'Parole in kana' : d.name}</b>
                  <span>{seen ? 'Tra le carte che hai già visto' : 'Dalla prima stazione della linea'}</span>
                </span>
                <span className="count" aria-label={`${done} scritte a memoria su ${items.length}`}>{done}<span>/{items.length}</span></span>
                <Icon name="next" />
              </a>
            </li>
          )
        })}
      </ul>
      <p className="note">Il numero conta ciò che hai scritto a memoria senza aiuti. All’esame JLPT non si scrive a mano: qui serve a fissare i caratteri.</p>
    </>
  )
}

interface Task {
  item: StudyItem
  trace: boolean
}

export function WritingRound({ line }: { line: string }) {
  const { service, speaker, cards, settings, course } = useApp()
  const lines = linesOf(course.decks)
  const deck = lines.find((d) => d.id === line) ?? lines[0]!
  const newRound = (): Task[] =>
    pickWriting(poolOf(deck, cards).items, new Set(settings.written), ROUND)
      // Un carattere mai scritto prima si ricalca; le parole si scrivono direttamente.
      .map((item) => ({ item, trace: deck.id !== 'vocab' && !settings.written.includes(item.id) }))
  const [queue, setQueue] = useState(newRound)
  const [total, setTotal] = useState(queue.length)
  const [results, setResults] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [at, setAt] = useState(0)
  const [clean, setClean] = useState(true)
  const [turn, setTurn] = useState(0)
  const [strokes, setStrokes] = useState<Record<string, string[]>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    loadStrokes().then(setStrokes, () => setFailed(true))
  }, [])

  const exit = { href: '#scrittura', label: 'Scrittura' }
  const task = queue[0]

  if (!task) {
    const again = () => {
      const next = newRound()
      setQueue(next)
      setTotal(next.length)
      setResults(new Map())
      setTurn(turn + 1)
    }
    const items = [...results].map(([id, ok]) => ({ item: deck.items.find((i) => i.id === id)!, ok }))
    return (
      <Focus
        exit={exit} line={deck.id}
        dock={
          <>
            <button type="button" className="secondary" onClick={again}>Altro giro</button>
            <a className="primary" href="#oggi">Torna a oggi</a>
          </>
        }
      >
        <article className="terminal">
          <h1 tabIndex={-1}><span lang="ja">書取</span><span>Giro completato</span></h1>
          <ul className="written-list">
            {items.map(({ item, ok }) => (
              <li key={item.id}>
                <b lang="ja">{textOf(item)}</b>
                <span data-ok={ok || undefined}>{ok && <Icon name="check" />}{ok ? 'A memoria' : 'Con aiuto, tornerà'}</span>
              </li>
            ))}
          </ul>
        </article>
      </Focus>
    )
  }

  const { item, trace } = task
  const text = textOf(item)
  const chars = [...text]
  const done = at >= chars.length
  const station = deck.stations.findIndex((s) => s.items.includes(item))

  const onChar = (ok: boolean) => {
    setClean(clean && ok)
    setAt(at + 1)
    if (at + 1 === chars.length && settings.autoSpeak && item.kind !== 'kanji') speaker.speak(text)
  }
  const restart = () => {
    setAt(0)
    setClean(true)
    setTurn(turn + 1)
  }
  const next = () => {
    const rest = queue.slice(1)
    if (trace) setQueue(reinsert(rest, { item, trace: false }, 2))
    else {
      setQueue(rest)
      setResults(new Map(results).set(item.id, clean))
      const others = settings.written.filter((id) => id !== item.id)
      if (clean !== settings.written.includes(item.id)) service.updateSettings({ written: clean ? [...others, item.id] : others })
    }
    restart()
  }

  return (
    <Focus
      exit={exit} line={deck.id}
      progress={{ value: total - queue.length, total, label: `Scritti: ${NOUN[deck.id] ?? 'kana'}` }}
      dock={
        <>
          <button type="button" className="secondary" disabled={at === 0} onClick={restart}>Riscrivi</button>
          <button type="button" className="primary" disabled={!done} onClick={next}>Avanti</button>
        </>
      }
    >
      <article className="writing" key={turn}>
        <header>
          <StationCode code={stationCode(deck.code, station)} line={deck.id} size="s" />
          <span>{item.kind === 'kana' ? `${deck.name}, ` : ''}{item.kind === 'kana' ? deck.stations[station]!.label.toLowerCase() : deck.stations[station]!.label}</span>
        </header>
        <div className="writing-prompt">
          <h1 tabIndex={-1}>{item.kind === 'kana' ? item.romaji : item.kind === 'phrase' ? '' : item.it}</h1>
          {item.kind === 'kanji' && <p lang="ja">{[...item.on, ...item.kun].slice(0, 4).join('、')}</p>}
          {item.kind !== 'kanji' && <AudioButton text={text} />}
        </div>
        {chars.length > 1 && (
          <p className="cells" lang="ja" aria-label={`Scritti ${at} caratteri su ${chars.length}`}>
            {chars.map((c, i) => <span key={i} data-now={i === at || undefined}>{i < at ? c : ''}</span>)}
          </p>
        )}
        {failed && <p className="notice">Non riesco a caricare i tratti: controlla la connessione e riapri la pagina.</p>}
        {strokes && (
          <WritingPad
            // L'ultimo foglio resta in vista finché non si va avanti.
            key={Math.min(at, chars.length - 1)}
            char={chars[Math.min(at, chars.length - 1)]!} paths={strokes[chars[Math.min(at, chars.length - 1)]!]!}
            ghost={trace} onDone={onChar}
          />
        )}
      </article>
    </Focus>
  )
}
