import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { kanjiInfo, readings } from '../content/ja/index.ts'
import { toRomaji } from '../content/ja/romaji.ts'
import { shuffle } from '../domain/answer.ts'
import type { Reading, ReadingToken } from '../domain/types.ts'
import { useApp } from './context.ts'
import { Japanese, plainText } from './Japanese.tsx'

const isKanji = (c: string) => /\p{Script=Han}/u.test(c)
/** Toglie la punteggiatura finale, che nel testo serve ma nella scheda della parola no. */
const bare = (s: string) => s.replace(/[。、.,]$/, '')

export function Readings() {
  const { settings } = useApp()
  return (
    <div className="wrap page">
      <h1>Leggi</h1>
      <p className="lead">Testi brevi, dal più facile. Tocca una parola o un singolo ideogramma per vedere subito come si legge.</p>
      <ol className="rows">
        {readings.map((r) => (
          <li key={r.id}>
            <a href={`#testo-${r.id}`}>
              <b lang="ja">{plainText(r.heading)}</b>
              <span>{r.title}</span>
              <small>{r.level}{settings.readTexts.includes(r.id) && ', già letto'}</small>
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

interface Selection {
  sentence: number
  token: number
  char: number
}

export function ReadingScreen({ id }: { id: string }) {
  const { speaker } = useApp()
  const index = readings.findIndex((r) => r.id === id)
  const reading = readings[index]
  const [selected, setSelected] = useState<Selection>()
  const [furigana, setFurigana] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const [translation, setTranslation] = useState(false)

  // Il pannello cresce con il contenuto: la parola toccata non deve finirci sotto.
  useLayoutEffect(() => {
    const word = document.querySelector('.word[aria-pressed="true"]')?.getBoundingClientRect()
    const top = panel.current?.getBoundingClientRect().top
    if (word && top !== undefined && word.bottom > top - 12) window.scrollBy(0, word.bottom - top + 60)
  }, [selected])

  if (!reading) return <div className="wrap page"><h1>Testo non trovato</h1><a href="#leggi">Torna ai testi</a></div>
  const next = readings[index + 1]
  const sentence = selected && reading.sentences[selected.sentence]!
  const token = selected && sentence!.tokens[selected.token]!

  // Il tocco cade su un carattere: seleziona quello e insieme la parola che lo contiene.
  const select = (s: number, t: number) => (e: MouseEvent) => {
    const hit = e.target instanceof Element ? e.target.closest('[data-char]') : null
    setSelected({ sentence: s, token: t, char: Number(hit?.getAttribute('data-char') ?? 0) })
  }

  return (
    <>
      <main className="wrap page reader">
        <a className="link" href="#leggi">Tutti i testi</a>
        <h1><Japanese tokens={reading.heading} /></h1>
        <p className="lead">{reading.title}</p>
        <div className="chips" role="group" aria-label="Aiuti">
          <button type="button" aria-pressed={furigana} onClick={() => setFurigana(!furigana)}>Furigana</button>
          <button type="button" aria-pressed={translation} onClick={() => setTranslation(!translation)}>Traduzione</button>
          <button type="button" onClick={() => speaker.speak(reading.sentences.map((s) => plainText(s.tokens)).join(''))}>Ascolta tutto</button>
        </div>

        <div className="text">
          {reading.sentences.map((s, si) => (
            <div key={si}>
              <p lang="ja">
                {s.tokens.map((t, ti) => {
                  const on = selected?.sentence === si && selected.token === ti
                  return (
                    <button
                      type="button" className="word" key={ti} aria-pressed={on} onClick={select(si, ti)}
                    >
                      <Word token={t} furigana={furigana} active={on ? selected.char : undefined} />
                    </button>
                  )
                })}
              </p>
              {translation && <p className="note">{s.it}</p>}
            </div>
          ))}
        </div>

        <Questions reading={reading} />
        {next && <a className="secondary" href={`#testo-${next.id}`}>Prossimo: {next.title}</a>}
      </main>

      <aside className="lookup" ref={panel} aria-live="polite">
        <div className="wrap">
          {token ? (
            <Lookup
              token={token} active={selected.char}
              onPick={(char) => setSelected({ ...selected, char })}
              onWord={() => speaker.speak(bare(token.text))}
              onSentence={() => speaker.speak(plainText(sentence!.tokens))}
            />
          ) : (
            <p className="note">Tocca una parola o un ideogramma nel testo.</p>
          )}
        </div>
      </aside>
    </>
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
  onWord: () => void
  onSentence: () => void
}

function Lookup({ token, active, onPick, onWord, onSentence }: LookupProps) {
  const char = token.chars[active]!
  const info = kanjiInfo(char.char)
  const whole = token.chars.some((c) => !c.kana)
  const withRomaji = (list: string[]) => list.map((r) => r.replace('.', '')).map((r) => `${r} (${toRomaji(r)})`).join('、')
  return (
    <>
      <div className="lookup-word">
        <p><b lang="ja">{bare(token.text)}</b> <span lang="ja">{token.kana !== bare(token.text) && token.kana}</span></p>
        <p><strong>{bare(token.romaji)}</strong> <span>{token.gloss}</span></p>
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
          <b lang="ja">{char.char}</b> {info.it}.{' '}
          {whole && <>Qui non ha una lettura sua: {bare(token.text)} si legge {bare(token.romaji)} tutto intero. </>}
          {info.on.length > 0 && <>On <span lang="ja">{withRomaji(info.on)}</span>. </>}
          {info.kun.length > 0 && <>Kun <span lang="ja">{withRomaji(info.kun)}</span>.</>}
        </p>
      )}
      <div className="pair">
        <button type="button" className="secondary" onClick={onWord}>Senti la parola</button>
        <button type="button" className="secondary" onClick={onSentence}>Senti la frase</button>
      </div>
    </>
  )
}

function Questions({ reading }: { reading: Reading }) {
  const { service, settings } = useApp()
  const shuffled = useMemo(() => reading.questions.map((q) => shuffle(q.options)), [reading])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const answer = (i: number, option: string) => {
    const next = { ...answers, [i]: option }
    setAnswers(next)
    if (Object.keys(next).length === reading.questions.length && !settings.readTexts.includes(reading.id))
      service.updateSettings({ readTexts: [...settings.readTexts, reading.id] })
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
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
