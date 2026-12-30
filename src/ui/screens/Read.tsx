import { Fragment, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { kanjiInfo } from '../../content/ja/script.ts'
import { toRomaji } from '../../content/ja/romaji.ts'
import { correctWords, isSentenceCorrect, shuffle } from '../../domain/answer.ts'
import { stationCode } from '../../domain/route.ts'
import type { Reading, ReadingToken } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/layout.tsx'
import { RouteList, StationCode } from '../components/rail.tsx'
import { isKanji, plainText, romajiOf } from '../components/text.tsx'
import { AudioButton } from '../components/voice.tsx'
import { useApp, useVoice } from '../context.ts'

/** Toglie la punteggiatura finale, che nel testo serve ma nella scheda della parola no. */
const bare = (s: string) => s.replace(/[。、.,!?;:”"]+$/, '')

const lineId = (text: string, line: number) => `${text}:${line}`

export function Readings() {
  const { settings, course } = useApp()
  const { readings, script } = course
  const next = readings.find((r) => !settings.readTexts.includes(r.id))
  return (
    <>
      <PageHead native="読解" title="Leggi">
        {script
          ? 'Testi brevi, dal più facile. Tocca una parola o un ideogramma per vedere come si legge, poi trascrivi ogni riga in romaji per completare il testo.'
          : 'Testi brevi, dal più facile. Leggi, tocca le parole sottolineate per la traduzione, poi riscrivi ogni riga sotto dettatura per completare il testo.'}
      </PageHead>
      <RouteList
        line="neutral"
        stops={readings.map((r, i) => {
          const done = settings.readTexts.includes(r.id)
          const lines = r.sentences.filter((_, l) => settings.transcribed.includes(lineId(r.id, l))).length
          return {
            href: `#testo-${r.id}`, code: stationCode('R', i), detail: `${r.title}. ${r.level}`,
            title: <span lang={course.id}>{plainText(r.heading)}</span>,
            state: done ? 'done' : r === next ? 'here' : 'ahead',
            status: done ? 'Letto' : lines ? `${lines}/${r.sentences.length} righe` : r === next ? 'Prossimo' : 'Da leggere',
          }
        })}
      />
    </>
  )
}

interface Selection {
  sentence: number
  token: number
  char: number
}

export function ReadingScreen({ id }: { id: string }) {
  const { settings, service, speaker, course } = useApp()
  const { readings, script } = course
  // In inglese il testo si vede scritto: per copiarlo non serve capirlo, sotto dettatura sì.
  const [dictation, setDictation] = useState(false)
  const canHear = useVoice() !== false
  const index = readings.findIndex((r) => r.id === id)
  const reading = readings[index]
  const [selected, setSelected] = useState<Selection>()
  const [furigana, setFurigana] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const [translation, setTranslation] = useState(false)
  const [answered, setAnswered] = useState(false)

  // Il pannello cresce con il contenuto: la parola toccata non deve finirci sotto.
  useLayoutEffect(() => {
    const word = document.querySelector('.word[aria-pressed="true"]')?.getBoundingClientRect()
    const top = panel.current?.getBoundingClientRect().top
    if (word && top !== undefined && word.bottom > top - 12) window.scrollBy(0, word.bottom - top + 60)
  }, [selected])

  if (!reading) return <><h1>Testo non trovato</h1><a href="#leggi">Torna ai testi</a></>
  const next = readings[index + 1]
  const isWritten = (line: number) => settings.transcribed.includes(lineId(id, line))
  // Senza una voce il dettato non si può fare: bastano le domande.
  const required = script || canHear
  const written = required ? reading.sentences.filter((_, i) => isWritten(i)).length : reading.sentences.length
  const complete = settings.readTexts.includes(id)
  const verb = script ? 'trascrivere' : 'scrivere sotto dettatura'
  const missing = [
    written < reading.sentences.length && (reading.sentences.length - written === 1 ? `una riga da ${verb}` : `${reading.sentences.length - written} righe da ${verb}`),
    !answered && 'le domande',
  ].filter(Boolean).join(' e ')

  const completeIf = (allLines: boolean, questions: boolean) =>
    allLines && questions && !complete ? { readTexts: [...settings.readTexts, id] } : {}
  const onLine = async (line: number) => {
    await service.updateSettings({
      transcribed: [...settings.transcribed, lineId(id, line)],
      ...completeIf(written + 1 === reading.sentences.length, answered),
    })
    if (settings.autoSpeak && script) speaker.speak(plainText(reading.sentences[line]!.tokens))
    // Si prosegue sulla prossima riga ancora da scrivere, senza staccare le mani dalla tastiera.
    document.querySelector<HTMLInputElement>('.transcribe input')?.focus()
  }
  const onAnswered = () => {
    setAnswered(true)
    const patch = completeIf(written === reading.sentences.length, true)
    if (patch.readTexts) service.updateSettings(patch)
  }
  const sentence = selected && reading.sentences[selected.sentence]!
  const token = selected && sentence!.tokens[selected.token]!

  // Il tocco cade su un carattere: seleziona quello e insieme la parola che lo contiene.
  const select = (s: number, t: number) => (e: MouseEvent) => {
    const hit = e.target instanceof Element ? e.target.closest('[data-char]') : null
    setSelected({ sentence: s, token: t, char: Number(hit?.getAttribute('data-char') ?? 0) })
  }

  return (
    <div className="reader">
      <article>
        <a className="bar-action" href="#leggi"><Icon name="back" />Tutti i testi</a>
        <header className="reader-head">
          <StationCode code={stationCode('R', index)} line="neutral" size="l" />
          <h1 lang={course.id} tabIndex={-1}>
            {script ? reading.heading.map((t, i) => <span className="token" key={i}><Word token={t} furigana active={undefined} /></span>) : plainText(reading.heading)}
          </h1>
          <p>{reading.title}. {reading.level}{complete && ', completato'}</p>
        </header>
        <div className="tools" role="group" aria-label="Aiuti alla lettura">
          {script && <button type="button" className="tool" aria-pressed={furigana} onClick={() => setFurigana(!furigana)}>Furigana</button>}
          <button type="button" className="tool" aria-pressed={translation} onClick={() => setTranslation(!translation)}>Traduzione</button>
          <AudioButton text={reading.sentences.map((s) => plainText(s.tokens)).join(script ? '' : ' ')} label="Ascolta" />
          {!script && canHear && written < reading.sentences.length && (
            <button type="button" className="tool" aria-pressed={dictation} onClick={() => { setDictation(!dictation); setSelected(undefined) }}>
              <Icon name="strokes" />Dettato
            </button>
          )}
        </div>

        <div className="text" data-furigana={furigana || undefined}>
          {reading.sentences.map((s, si) => (
            <div key={si}>
              {!(dictation && !isWritten(si)) && <p lang={course.id}>
                {s.tokens.map((t, ti) => {
                  if (!script && !t.gloss) return <Fragment key={ti}>{t.text} </Fragment>
                  const on = selected?.sentence === si && selected.token === ti
                  const word = (
                    <button
                      type="button" className="word" key={ti} aria-pressed={on} onClick={select(si, ti)}
                    >
                      {script ? <Word token={t} furigana={furigana} active={on ? selected.char : undefined} /> : t.text}
                    </button>
                  )
                  return script ? word : <Fragment key={ti}>{word} </Fragment>
                })}
              </p>}
              {isWritten(si)
                ? <p className="transcribed"><Icon name="check" />{script ? <span lang="ja-Latn">{romajiOf(s.tokens)}</span> : <span>Scritta sotto dettatura</span>}</p>
                : (script || dictation) && <Transcribe tokens={s.tokens} line={si + 1} onDone={() => onLine(si)} />}
              {translation && <p className="translation">{s.it}</p>}
            </div>
          ))}
        </div>

        <Questions reading={reading} onAnswered={onAnswered} />
        <p className="reader-status" role="status" data-done={complete || undefined}>
          {complete ? <><Icon name="check" />Testo completato</> : `Per completare il testo: ${missing}.`}
        </p>
        {next && <a className="secondary" href={`#testo-${next.id}`}>Prossimo testo: {next.title}<Icon name="next" /></a>}
      </article>

      <aside className="lookup" ref={panel} aria-live="polite" aria-label="Parola selezionata">
        <div>
          {token ? (
            <Lookup
              token={token} active={selected.char}
              onPick={(char) => setSelected({ ...selected, char })}
              sentence={plainText(sentence!.tokens)} onClose={() => setSelected(undefined)}
            />
          ) : (
            <p className="note">{script ? 'Tocca una parola o un ideogramma nel testo.' : 'Tocca una parola sottolineata nel testo.'}</p>
          )}
        </div>
      </aside>
    </div>
  )
}

function Word({ token, furigana, active }: { token: ReadingToken; furigana: boolean; active: number | undefined }) {
  const tail = token.text.slice(bare(token.text).length)
  const whole = token.chars.some((c) => !c.kana)
  const chars = token.chars.map((c, i) => {
    const glyph = <span data-char={i} data-active={active === i || undefined} key={i}>{c.char}</span>
    return furigana && !whole && isKanji(c.char) ? <ruby key={i} data-char={i}>{glyph}<rt>{c.kana}</rt></ruby> : glyph
  })
  return <>{furigana && whole ? <ruby>{chars}<rt>{token.kana}</rt></ruby> : chars}{tail}</>
}

interface LookupProps {
  token: ReadingToken
  active: number
  onPick: (char: number) => void
  sentence: string
  onClose: () => void
}

function Lookup({ token, active, onPick, sentence, onClose }: LookupProps) {
  const { course } = useApp()
  const char = token.chars[active]
  const info = char && kanjiInfo(char.char)
  const whole = token.chars.some((c) => !c.kana)
  const withRomaji = (list: string[]) => list.map((r) => r.replace('.', '')).map((r) => `${r} (${toRomaji(r)})`).join('、')
  return (
    <>
      <div className="lookup-word">
        <p><b lang={course.id}>{bare(token.text)}</b> <span lang="ja">{course.script && token.kana !== bare(token.text) && token.kana}</span></p>
        <p><span className="reading" lang="ja-Latn">{bare(token.romaji)}</span> <span>{token.gloss}</span></p>
      </div>
      {(token.chars.length > 1 || info) && (
        <div className="lookup-chars" role="group" aria-label="Caratteri della parola">
          {token.chars.map((c, i) => (
            <button type="button" key={i} aria-pressed={i === active} onClick={() => onPick(i)}>
              <b lang="ja">{c.char}</b>
              {c.romaji && <small>{c.romaji}</small>}
            </button>
          ))}
        </div>
      )}
      {info && (
        <p className="lookup-kanji">
          <b lang="ja">{char!.char}</b> {info.it}.{' '}
          {whole && <>Qui non ha una lettura sua: {bare(token.text)} si legge {bare(token.romaji)} tutto intero. </>}
          {info.on.length > 0 && <>On <span lang="ja">{withRomaji(info.on)}</span>. </>}
          {info.kun.length > 0 && <>Kun <span lang="ja">{withRomaji(info.kun)}</span>.</>}
        </p>
      )}
      <div className="tools">
        <AudioButton text={bare(token.text)} label="Parola" />
        <AudioButton text={sentence} label="Frase" />
        <button type="button" className="bar-action" onClick={onClose}><Icon name="close" />Chiudi</button>
      </div>
    </>
  )
}

/** Una riga da trascrivere in romaji, o da scrivere sotto dettatura. Dopo due errori si può vedere la soluzione, ma va comunque scritta. */
function Transcribe({ tokens, line, onDone }: { tokens: ReadingToken[]; line: number; onDone: () => void }) {
  const { course: { script, id } } = useApp()
  const [typed, setTyped] = useState('')
  const [misses, setMisses] = useState(0)
  const [wrong, setWrong] = useState(false)
  const [shown, setShown] = useState(false)
  const right = wrong ? correctWords(tokens, typed) : 0
  const check = () => {
    if (!typed.trim()) return
    if (isSentenceCorrect(tokens, typed)) return onDone()
    setWrong(true)
    setMisses(misses + 1)
  }
  return (
    <form className="transcribe" onSubmit={(e) => { e.preventDefault(); check() }}>
      <div>
        {!script && <AudioButton text={plainText(tokens)} label="Senti" />}
        <input
          aria-label={script ? `Riga ${line} in romaji` : `Riga ${line} sotto dettatura`} placeholder={script ? 'Scrivi la riga in romaji' : 'Ascolta e scrivi'} value={typed}
          onChange={(e) => { setTyped(e.target.value); setWrong(false) }} data-result={wrong ? 'no' : undefined}
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done"
        />
        <button type="submit" className="tool" aria-label={`Controlla la riga ${line}`}><Icon name="check" /></button>
      </div>
      <p role="status" data-miss={wrong || undefined}>
        {wrong && (right === 0
          ? 'Rivedi dalla prima parola.'
          : right === tokens.length
            ? 'C’è qualcosa di troppo alla fine.'
            : <>Giusto fino a <span lang={id}>{bare(tokens[right - 1]!.text)}</span>, poi rivedi.</>)}
      </p>
      {shown && (script ? <p lang="ja-Latn">{romajiOf(tokens)}</p> : <p lang={id}>{plainText(tokens)}</p>)}
      {misses >= 2 && !shown && <button type="button" className="link" onClick={() => setShown(true)}>Mostra la soluzione</button>}
    </form>
  )
}

function Questions({ reading, onAnswered }: { reading: Reading; onAnswered: () => void }) {
  const shuffled = useMemo(() => reading.questions.map((q) => shuffle(q.options)), [reading])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const answer = (i: number, option: string) => {
    const next = { ...answers, [i]: option }
    setAnswers(next)
    if (Object.keys(next).length === reading.questions.length) onAnswered()
  }
  return (
    <section className="questions">
      <h2>Hai capito?</h2>
      {reading.questions.map((q, i) => (
        <div key={i} role="group" aria-label={q.question}>
          <p><b>{q.question}</b></p>
          {shuffled[i]!.map((o) => (
            <button
              type="button" key={o} disabled={answers[i] !== undefined} onClick={() => answer(i, o)}
              data-result={answers[i] === undefined ? undefined : o === q.options[0] ? 'ok' : o === answers[i] ? 'no' : undefined}
            >
              {o}
              {answers[i] !== undefined && (o === q.options[0] ? <Icon name="check" /> : o === answers[i] && <Icon name="close" />)}
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
