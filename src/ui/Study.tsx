import { useCallback, useEffect, useRef, useState } from 'react'
import { decks, phrases } from '../content/ja/index.ts'
import { isRomajiCorrect } from '../domain/answer.ts'
import { buildQueue, pickNew, planToday, reinsert, startOfTomorrow, DAY } from '../domain/session.ts'
import type { Grade, StudyItem } from '../domain/types.ts'
import { useApp } from './context.ts'
import { Japanese, plainText } from './Japanese.tsx'
import { Mic } from './Mic.tsx'
import { PhraseBuilder, PhraseNotes } from './Phrase.tsx'
import { Sign } from './Sign.tsx'
import { Strokes } from './Strokes.tsx'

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
  const [answers, setAnswers] = useState<boolean[]>([])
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
  }

  const answer = useCallback(
    async (grade: Grade) => {
      if (!item || busy.current) return
      busy.current = true
      try {
        const card = await service.answer(item.id, grade)
        setQueue((q) => {
          const rest = q.slice(1)
          if (card.phase === 'review') return rest
          return reinsert(rest, item, grade === 'again' ? GAP.again : GAP.learning)
        })
        setAnswers((a) => [...a, grade !== 'again'])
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
    setQueue(buildQueue({ due, fresh: pickNew(decks, cards, settings, 10) }))
    setAnswers([])
  }

  useEffect(() => {
    if (item && showBack && settings.autoSpeak) speaker.speak(speech(item))
  }, [item, showBack, settings.autoSpeak, speaker])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.target instanceof HTMLElement && e.target.closest('input, button, a')) return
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

  const top = (
    <header className="study-top">
      <a href="#oggi">Chiudi</a>
      <span>{item ? `Ne restano ${queue.length}` : 'Capolinea'}</span>
      <button type="button" className="link" onClick={undo} disabled={!answers.length}>Annulla</button>
    </header>
  )

  if (!item) {
    const now = Date.now()
    const tomorrow = [...cards.values()].filter((c) => c.due < startOfTomorrow(now) + DAY).length
    const right = answers.filter(Boolean).length
    const canAdd = pickNew(decks, cards, settings, 1).length > 0
    return (
      <div className="study">
        {top}
        <Sign deck="hiragana" left="Oggi" right="Domani">
          <h1 lang="ja">おわり</h1>
          <p>Finito per oggi</p>
        </Sign>
        <div className="wrap controls">
          <p className="summary">
            {answers.length > 0 && <>{right} risposte giuste su {answers.length}. </>}
            {tomorrow === 0 ? 'Domani niente ripassi, solo carte nuove.' : `Ripassi per domani: ${tomorrow}.`}
          </p>
          <a className="primary" href="#oggi">Torna a oggi</a>
          {canAdd && <button type="button" className="secondary" onClick={addMore}>Altre 10 carte nuove</button>}
        </div>
      </div>
    )
  }

  const deck = decks.find((d) => d.id === item.deck)!
  const isFirstOfLesson =
    isIntro && item.kind === 'phrase' && phrases.find((p) => p.lesson === item.lesson)?.id === item.id
  const main = item.kind === 'phrase' ? '' : item.kind === 'vocab' ? item.word : item.char
  return (
    <div className="study">
      {top}
      <Sign deck={item.deck} left={deck.name} right={isIntro ? 'Carta nuova' : 'Ripasso'}>
        {item.kind === 'phrase' && (
          <>
            <h1 className="phrase">{showBack ? <Japanese tokens={item.tokens} /> : item.it}</h1>
            <p>{showBack ? item.it : '\u00a0'}</p>
          </>
        )}
        {item.kind !== 'phrase' && <><h1 lang="ja" className={main.length > 5 ? 'long' : main.length > 2 ? 'word' : 'char'}>{main}</h1>
        <p lang={item.kind === 'vocab' ? 'ja' : undefined}>
          {item.kind === 'kana' && (showBack ? item.romaji : '\u00a0')}
          {item.kind === 'vocab' && ((showBack || settings.showReading) && item.reading !== item.word ? item.reading : '\u00a0')}
          {item.kind === 'kanji' && (showBack ? item.it : '\u00a0')}
        </p></>}
      </Sign>

      <div className="wrap controls">
        {showBack && (isIntro || item.kind !== 'kana') && (
          <Back item={item} firstOfLesson={isFirstOfLesson} onSpeak={() => speaker.speak(speech(item))} />
        )}

        {isIntro && (
          <div className="pair">
            <button type="button" className="secondary" onClick={() => answer('easy')}>La so già</button>
            <button type="button" className="primary" onClick={continueIntro} autoFocus>Avanti</button>
          </div>
        )}

        {!isIntro && item.kind === 'kana' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (revealed) answer(correct ? 'good' : 'again')
              else if (typed.trim()) setRevealed(true)
            }}
          >
            <label htmlFor="romaji">Come si legge?</label>
            <input
              id="romaji" value={typed} readOnly={revealed} autoFocus
              onChange={(e) => setTyped(e.target.value)}
              data-result={revealed ? (correct ? 'ok' : 'no') : undefined}
              autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              placeholder="in romaji, per esempio ka"
            />
            <p className="verdict" role="status">
              {revealed && (correct ? 'Giusto.' : <>No, si legge <b>{item.romaji}</b>.</>)}
            </p>
            <div className="pair">
              {revealed
                ? !correct && <button type="button" className="secondary" onClick={() => answer('good')}>Era una svista</button>
                : <button type="button" className="secondary" onClick={() => setRevealed(true)}>Non lo so</button>}
              <button type="submit" className="primary">{revealed ? 'Avanti' : 'Controlla'}</button>
            </div>
          </form>
        )}

        {!isIntro && item.kind === 'kana' && revealed && <Back item={item} firstOfLesson={false} onSpeak={() => speaker.speak(speech(item))} />}

        {!isIntro && builds && item.kind === 'phrase' && !revealed && (
          <PhraseBuilder
            key={`${item.id}${answers.length}`} item={item}
            onCheck={(ok) => {
              setBuilt(ok)
              setRevealed(true)
            }}
          />
        )}
        {!isIntro && builds && revealed && (
          <>
            <p className="ask" role="status">{built ? 'Giusto.' : 'Non proprio.'} Ora dilla ad alta voce.</p>
            <div className="pair">
              {!built && <button type="button" className="secondary" onClick={() => answer('good')}>Andava bene</button>}
              <button type="button" className="primary" onClick={() => answer(built ? 'good' : 'again')}>Avanti</button>
            </div>
          </>
        )}

        {!isIntro && !builds && item.kind !== 'kana' && !revealed && (
          <>
            <p className="ask">{item.kind === 'phrase' ? 'Dillo in giapponese, ad alta voce.' : item.kind === 'vocab' ? 'Che cosa significa?' : 'Significato e letture?'}</p>
            {item.kind === 'phrase' && <Mic key={item.id} tokens={item.tokens} />}
            <button type="button" className="primary" onClick={() => setRevealed(true)}>Mostra</button>
          </>
        )}

        {!isIntro && !builds && item.kind !== 'kana' && revealed && (
          <div className="grades" role="group" aria-label="Com'è andata?">
            {GRADES.map(({ grade, label }) => (
              <button type="button" key={grade} data-grade={grade} onClick={() => answer(grade)}>
                {label}
                <small>{interval(service.preview(item.id, grade).due - Date.now())}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Back({ item, firstOfLesson, onSpeak }: { item: StudyItem; firstOfLesson: boolean; onSpeak: () => void }) {
  const listen = <button type="button" className="secondary listen" onClick={onSpeak}>Ascolta</button>
  if (item.kind === 'phrase')
    return (
      <div className="back">
        <div className="listen-row">{listen}<Mic key={item.id} tokens={item.tokens} /></div>
        <PhraseNotes key={item.id} item={item} open={firstOfLesson} />
      </div>
    )
  if (item.kind === 'vocab') return <div className="back"><p className="meaning">{item.it}</p>{listen}</div>
  if (item.kind === 'kana') return <div className="back"><Strokes char={item.char} />{listen}</div>
  return (
    <div className="back kanji-back">
      <Strokes char={item.char} />
      <div>
        <dl>
          <dt>On</dt><dd lang="ja">{item.on.join('、')}</dd>
          {item.kun.length > 0 && <><dt>Kun</dt><dd lang="ja">{item.kun.join('、')}</dd></>}
        </dl>
        <ul>
          {item.examples.map((e) => (
            <li key={e.word}><span lang="ja">{e.word}（{e.reading}）</span> {e.it}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
