import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { decks, lessons, phrases, strokesOf } from '../../content/ja/index.ts'
import { isPhraseCorrect, isRomajiCorrect, phraseTiles } from '../../domain/answer.ts'
import { buildNetwork, stationCode } from '../../domain/route.ts'
import { buildQueue, DAY, pickNew, planToday, reinsert, startOfTomorrow } from '../../domain/session.ts'
import type { DeckId, Grade, PhraseItem, StudyItem, Token } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { Focus } from '../components/layout.tsx'
import { StationCode } from '../components/rail.tsx'
import { StrokeOrder } from '../components/StrokeOrder.tsx'
import { Display, Japanese, Mixed, plainText } from '../components/text.tsx'
import { AudioButton, MicButton, MicResult, useMic } from '../components/voice.tsx'
import { useApp } from '../context.ts'

const GRADES: { grade: Grade; label: string }[] = [
  { grade: 'again', label: 'Sbagliata' },
  { grade: 'hard', label: 'A fatica' },
  { grade: 'good', label: 'Giusta' },
  { grade: 'easy', label: 'Facile' },
]

/** Quante carte far passare prima di rivedere quella appena vista. */
const GAP = { intro: 3, again: 3, learning: 8 }

const speech = (item: StudyItem) =>
  item.kind === 'phrase' ? plainText(item.tokens)
  : item.kind === 'vocab' ? item.reading.split('・')[0]!.replace('～', '') : item.char

function interval(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`
  const days = Math.round(minutes / 1440)
  return days < 60 ? `${days} g` : `${Math.round(days / 30)} mesi`
}

export function Study() {
  const { service, speaker, cards, settings } = useApp()
  const [queue, setQueue] = useState<StudyItem[]>(() => buildQueue(planToday(decks, cards, settings, Date.now())))
  const [introduced, setIntroduced] = useState<ReadonlySet<string>>(new Set())
  const [revealed, setRevealed] = useState(false)
  const [typed, setTyped] = useState('')
  const [built, setBuilt] = useState<boolean>()
  const [answers, setAnswers] = useState<{ deck: DeckId; ok: boolean; fresh: boolean }[]>([])
  const [total, setTotal] = useState(queue.length)
  const [picked, setPicked] = useState<number[]>([])
  const [drawing, setDrawing] = useState(false)
  // Cambia a ogni carta: fa ripartire la transizione e rimescola le tessere.
  const [turn, setTurn] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const item = queue[0]
  const isIntro = item !== undefined && !cards.has(item.id) && !introduced.has(item.id)
  const showBack = isIntro || revealed
  // Finché la frase è in apprendimento si compone; quando è un ripasso si dice a memoria.
  const builds =
    item?.kind === 'phrase' && item.tokens.length >= 3 && cards.get(item.id)?.phase !== 'review'
  const correct = item?.kind === 'kana' && isRomajiCorrect(item, typed)

  const reset = () => {
    setRevealed(false)
    setTyped('')
    setBuilt(undefined)
    setPicked([])
    setDrawing(false)
    setTurn((t) => t + 1)
  }

  const answer = useCallback(
    async (grade: Grade) => {
      if (!item || busy.current) return
      busy.current = true
      const fresh = !service.getSnapshot().cards.has(item.id)
      try {
        const card = await service.answer(item.id, grade)
        setQueue((q) => {
          const rest = q.slice(1)
          if (card.phase === 'review') return rest
          return reinsert(rest, item, grade === 'again' ? GAP.again : GAP.learning)
        })
        setAnswers((a) => [...a, { deck: item.deck, ok: grade !== 'again', fresh }])
        reset()
      } finally {
        busy.current = false
      }
    },
    [item, service],
  )

  const continueIntro = useCallback(() => {
    if (!item) return
    setIntroduced((s) => new Set(s).add(item.id))
    setQueue((q) => reinsert(q.slice(1), item, GAP.intro))
    reset()
  }, [item])

  const undo = async () => {
    const id = await service.undo()
    const undone = decks.flatMap((d) => d.items).find((i) => i.id === id)
    if (!undone) return
    setIntroduced((s) => new Set(s).add(undone.id))
    setQueue((q) => [undone, ...q.filter((i) => i.id !== id)])
    setAnswers((a) => a.slice(0, -1))
    reset()
  }

  const addMore = () => {
    const { due } = planToday(decks, cards, settings, Date.now())
    const more = buildQueue({ due, fresh: pickNew(decks, cards, settings, 10) })
    setQueue(more)
    setTotal(more.length)
    setAnswers([])
  }

  useEffect(() => {
    if (item && showBack && settings.autoSpeak) speaker.speak(speech(item))
  }, [item, showBack, settings.autoSpeak, speaker])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.target instanceof HTMLElement && e.target.closest('input, button, a, summary')) return
      const act = (fn: () => void) => {
        e.preventDefault()
        fn()
      }
      if (isIntro) {
        if (e.key === ' ' || e.key === 'Enter') act(continueIntro)
      } else if (item.kind === 'kana') {
        if (revealed && e.key === 'Enter') act(() => answer(correct ? 'good' : 'again'))
      } else if (builds) {
        if (revealed && (e.key === ' ' || e.key === 'Enter')) act(() => answer(built ? 'good' : 'again'))
      } else if (!revealed) {
        if (e.key === ' ' || e.key === 'Enter') act(() => setRevealed(true))
      } else {
        const g = GRADES[Number(e.key) - 1]
        if (g) act(() => answer(g.grade))
        else if (e.key === ' ') act(() => answer('good'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [item, isIntro, revealed, builds, built, correct, answer, continueIntro])

  const phrase = item?.kind === 'phrase' ? item : undefined
  const tiles = useMemo(() => (phrase ? phraseTiles(phrase, phrases) : []), [phrase, turn])
  const mic = useMic(phrase?.tokens)

  const exit = { href: '#oggi', label: 'Esci' }
  const undoButton = (
    <button type="button" className="bar-action" onClick={undo} disabled={!answers.length}><Icon name="undo" />Annulla</button>
  )

  if (!item) return <Terminal answers={answers} undo={undoButton} onMore={addMore} />

  const deck = decks.find((d) => d.id === item.deck)!
  const station = deck.stations.findIndex((s) => s.items.includes(item))
  const phase = cards.get(item.id)?.phase
  const state = isIntro ? 'Carta nuova' : phase === 'review' ? 'Ripasso' : phase === 'relearning' ? 'Da riprendere' : 'In studio'
  const quiz = !isIntro && item.kind === 'kana'
  const check = () => {
    if (revealed) {
      // Dentro il gesto dell'utente, così sul telefono la tastiera non si chiude tra una carta e l'altra.
      input.current?.focus()
      answer(correct ? 'good' : 'again')
    } else if (typed.trim()) setRevealed(true)
  }

  const dock = isIntro ? (
    <>
      <button type="button" className="secondary" onClick={() => answer('easy')}>La so già</button>
      <button type="button" className="primary" onClick={continueIntro}>Avanti</button>
    </>
  ) : quiz ? (
    <>
      {!revealed && <button type="button" className="secondary" onClick={() => setRevealed(true)}>Non lo so</button>}
      {revealed && !correct && <button type="button" className="secondary" onClick={() => answer('good')}>Era una svista</button>}
      <button type="submit" form="risposta" className="primary" aria-disabled={!revealed && !typed.trim()}>{revealed ? 'Avanti' : 'Controlla'}</button>
    </>
  ) : phrase && builds ? (
    revealed ? (
      <>
        {!built && <button type="button" className="secondary" onClick={() => answer('good')}>Andava bene</button>}
        <button type="button" className="primary" onClick={() => answer(built ? 'good' : 'again')}>Avanti</button>
      </>
    ) : (
      <>
        <button type="button" className="secondary" onClick={() => { setBuilt(false); setRevealed(true) }}>Non lo so</button>
        <button
          type="button" className="primary" disabled={!picked.length}
          onClick={() => { setBuilt(isPhraseCorrect(phrase, picked.map((i) => tiles[i]!))); setRevealed(true) }}
        >
          Controlla
        </button>
      </>
    )
  ) : !revealed ? (
    <button type="button" className="primary" onClick={() => setRevealed(true)}>Mostra la risposta</button>
  ) : (
    <div className="grades" role="group" aria-label="Com’è andata?">
      {GRADES.map(({ grade, label }) => (
        <button type="button" key={grade} data-grade={grade} onClick={() => answer(grade)}>
          {label}
          <small>{interval(service.preview(item.id, grade).due - Date.now())}</small>
        </button>
      ))}
    </div>
  )

  const canDraw = item.kind !== 'phrase' && item.kind !== 'vocab' && strokesOf(item.char) !== undefined
  return (
    <Focus
      exit={exit} line={item.deck} action={undoButton} dock={dock}
      progress={{ value: total - queue.length, total, label: 'Carte completate' }}
    >
      <article className="card" data-kind={item.kind}>
        <header>
          <StationCode code={stationCode(deck.code, station)} line={deck.id} size="s" />
          <span>{deck.name}</span>
          <span className="card-state">{state}</span>
        </header>

        <div className="stage" key={turn}>
          {drawing && canDraw
            ? <StrokeOrder char={item.char} />
            : phrase
              ? showBack
                ? <h1 className="sentence" data-long={plainText(phrase.tokens).length > 12 || undefined}><Japanese tokens={phrase.tokens} /></h1>
                : <h1 className="prompt">{phrase.it}</h1>
              : <Display as="h1" max={item.kind === 'vocab' ? 112 : 176}>{item.kind === 'vocab' ? item.word : 'char' in item ? item.char : ''}</Display>}
          <p className="stage-sub">
            {item.kind === 'kana' && showBack && <span className="reading">{item.romaji}</span>}
            {item.kind === 'vocab' && (showBack || settings.showReading) && item.reading !== item.word && <span lang="ja">{item.reading}</span>}
            {item.kind === 'vocab' && showBack && <span className="meaning">{item.it}</span>}
            {item.kind === 'kanji' && showBack && <span className="meaning">{item.it}</span>}
            {phrase && showBack && <span className="meaning">{phrase.it}</span>}
          </p>
        </div>

        <div className="tools">
          {showBack && <AudioButton text={speech(item)} />}
          {showBack && canDraw && (
            <button type="button" className="tool" aria-pressed={drawing} onClick={() => setDrawing(!drawing)}>
              <Icon name="strokes" />Tratti
            </button>
          )}
          {phrase && (showBack || !builds) && <MicButton mic={mic} />}
        </div>

        <div className="detail">
          {phrase && <MicResult mic={mic} />}
          {quiz && (
            <form id="risposta" onSubmit={(e) => { e.preventDefault(); check() }}>
              <label htmlFor="romaji">Come si legge?</label>
              <input
                id="romaji" ref={input} value={typed} readOnly={revealed} autoFocus
                onChange={(e) => setTyped(e.target.value)}
                data-result={revealed ? (correct ? 'ok' : 'no') : undefined}
                autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                placeholder="in romaji, per esempio ka"
              />
              <Verdict ok={revealed ? correct : undefined}>{correct ? 'Giusto' : 'Da rivedere'}</Verdict>
            </form>
          )}
          {phrase && builds && !isIntro && (revealed
            ? <Verdict ok={built}>{built ? 'Giusto. Ora dilla ad alta voce' : 'Non proprio. Leggila, poi dilla ad alta voce'}</Verdict>
            : <Builder tiles={tiles} picked={picked} onChange={setPicked} />)}
          {!showBack && !builds && item.kind !== 'kana' && (
            <p className="ask">{item.kind === 'phrase' ? 'Dillo in giapponese, ad alta voce.' : item.kind === 'vocab' ? 'Che cosa significa?' : 'Significato e letture?'}</p>
          )}
          {phrase && showBack && <PhraseNotes key={turn} item={phrase} intro={isIntro} />}
          {item.kind === 'kanji' && showBack && (
            <>
              <dl className="readings">
                <div><dt>On</dt><dd lang="ja">{item.on.join('、')}</dd></div>
                {item.kun.length > 0 && <div><dt>Kun</dt><dd lang="ja">{item.kun.join('、')}</dd></div>}
              </dl>
              {item.examples.length > 0 && (
                <ul className="examples">
                  {item.examples.map((e) => (
                    <li key={e.word}><b lang="ja">{e.word}</b><span lang="ja">{e.reading}</span><span>{e.it}</span></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </article>
    </Focus>
  )
}

function Verdict({ ok, children }: { ok: boolean | undefined; children: React.ReactNode }) {
  return (
    <p className="verdict" role="status" data-ok={ok}>
      {ok !== undefined && <><Icon name={ok ? 'check' : 'close'} /><span>{children}</span></>}
    </p>
  )
}

function PhraseNotes({ item, intro }: { item: PhraseItem; intro: boolean }) {
  const lesson = lessons.find((l) => l.id === item.lesson)!
  const firstOfLesson = phrases.find((p) => p.lesson === item.lesson) === item
  return (
    <div className="notes">
      {item.tokens.length > 1 && (
        <details open={intro}>
          <summary>Parola per parola</summary>
          <ul className="gloss">
            {item.tokens.map((t, i) => <li key={i}><b lang="ja">{t.text}</b><span>{t.gloss}</span></li>)}
          </ul>
        </details>
      )}
      <details open={intro && firstOfLesson}>
        <summary>Grammatica: {lesson.title}</summary>
        {lesson.grammar.map((g) => <p key={g.title}><b><Mixed>{g.title}</Mixed>.</b> <Mixed>{g.text}</Mixed></p>)}
      </details>
    </div>
  )
}

function Builder({ tiles, picked, onChange }: { tiles: Token[]; picked: number[]; onChange: (picked: number[]) => void }) {
  const { settings } = useApp()
  const tile = (t: Token) => (
    <>
      <span lang="ja">{t.text}</span>
      <small lang={settings.showRomaji ? 'ja-Latn' : 'ja'}>{settings.showRomaji ? t.romaji : t.kana}</small>
    </>
  )
  return (
    <div className="builder">
      <div className="slots" role="group" aria-label="La tua frase">
        {picked.length === 0 && <p>Tocca le parole nell’ordine giusto</p>}
        {picked.map((i) => (
          <button type="button" key={i} onClick={() => onChange(picked.filter((p) => p !== i))}>{tile(tiles[i]!)}</button>
        ))}
      </div>
      <div className="tiles-pick" role="group" aria-label="Parole disponibili">
        {tiles.map((t, i) => (
          <button type="button" key={i} disabled={picked.includes(i)} onClick={() => onChange([...picked, i])}>{tile(t)}</button>
        ))}
      </div>
    </div>
  )
}

interface TerminalProps {
  answers: { deck: DeckId; ok: boolean; fresh: boolean }[]
  undo: React.ReactNode
  onMore: () => void
}

/** Il capolinea della sessione: solo numeri veri e la prossima cosa da fare. */
function Terminal({ answers, undo, onMore }: TerminalProps) {
  const { cards, settings } = useApp()
  const now = Date.now()
  const tomorrow = [...cards.values()].filter((c) => c.due < startOfTomorrow(now) + DAY).length
  const canAdd = pickNew(decks, cards, settings, 1).length > 0
  const { current, finished } = buildNetwork(decks, cards, settings)
  const station = current.stations[current.at]!
  const rows = decks
    .map((d) => ({ deck: d, own: answers.filter((a) => a.deck === d.id) }))
    .filter((r) => r.own.length > 0)
  return (
    <Focus
      exit={{ href: '#oggi', label: 'Esci' }} line={current.deck.id} action={undo}
      dock={
        <>
          {canAdd && <button type="button" className="secondary" onClick={onMore}>Altre 10 nuove</button>}
          <a className="primary" href="#oggi">Torna a oggi</a>
        </>
      }
    >
      <article className="terminal">
        <header>
          <h1 tabIndex={-1}><span lang="ja">終点</span><span>{answers.length ? 'Sessione completata' : 'Nessuna partenza ora'}</span></h1>
        </header>
        {rows.length > 0 && (
          <table>
            <thead><tr><th scope="col">Linea</th><th scope="col">Nuove</th><th scope="col">Risposte giuste</th></tr></thead>
            <tbody>
              {rows.map(({ deck, own }) => (
                <tr key={deck.id}>
                  <th scope="row"><StationCode code={deck.code} line={deck.id} size="s" /> {deck.name}</th>
                  <td>{own.filter((a) => a.fresh).length}</td>
                  <td>{own.filter((a) => a.ok).length}<span>/{own.length}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <dl className="next-up">
          <div><dt>Ripassi per domani</dt><dd className="count">{tomorrow}</dd></div>
          {!finished && (
            <div>
              <dt>Prossima stazione</dt>
              <dd><StationCode code={station.code} line={current.deck.id} size="s" /> <span lang="ja">{station.name}</span> {station.label}</dd>
            </div>
          )}
        </dl>
      </article>
    </Focus>
  )
}
