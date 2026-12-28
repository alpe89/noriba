import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { kanjiInfo, readings } from '../../content/ja/index.ts'
import { toRomaji } from '../../content/ja/romaji.ts'
import { shuffle } from '../../domain/answer.ts'
import { stationCode } from '../../domain/route.ts'
import type { Reading, ReadingToken } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/layout.tsx'
import { RouteList, StationCode } from '../components/rail.tsx'
import { isKanji, plainText } from '../components/text.tsx'
import { AudioButton } from '../components/voice.tsx'
import { useApp } from '../context.ts'

/** Toglie la punteggiatura finale, che nel testo serve ma nella scheda della parola no. */
const bare = (s: string) => s.replace(/[。、.,]$/, '')

export function Readings() {
  const { settings } = useApp()
  const next = readings.find((r) => !settings.readTexts.includes(r.id))
  return (
    <>
      <PageHead native="読解" title="Leggi">
        Testi brevi, dal più facile. Tocca una parola o un singolo ideogramma per vedere come si legge.
      </PageHead>
      <RouteList
        line="neutral"
        stops={readings.map((r, i) => {
          const done = settings.readTexts.includes(r.id)
          return {
            href: `#testo-${r.id}`, code: stationCode('R', i), detail: `${r.title}. ${r.level}`,
            title: <span lang="ja">{plainText(r.heading)}</span>,
            state: done ? 'done' : r === next ? 'here' : 'ahead',
            status: done ? 'Letto' : r === next ? 'Prossimo' : 'Da leggere',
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
  const { settings } = useApp()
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

  if (!reading) return <><h1>Testo non trovato</h1><a href="#leggi">Torna ai testi</a></>
  const next = readings[index + 1]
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
          <h1 lang="ja" tabIndex={-1}>
            {reading.heading.map((t, i) => <span className="token" key={i}><Word token={t} furigana active={undefined} /></span>)}
          </h1>
          <p>{reading.title}. {reading.level}{settings.readTexts.includes(id) && ', già letto'}</p>
        </header>
        <div className="tools" role="group" aria-label="Aiuti alla lettura">
          <button type="button" className="tool" aria-pressed={furigana} onClick={() => setFurigana(!furigana)}>Furigana</button>
          <button type="button" className="tool" aria-pressed={translation} onClick={() => setTranslation(!translation)}>Traduzione</button>
          <AudioButton text={reading.sentences.map((s) => plainText(s.tokens)).join('')} label="Ascolta" />
        </div>

        <div className="text" data-furigana={furigana || undefined}>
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
              {translation && <p className="translation">{s.it}</p>}
            </div>
          ))}
        </div>

        <Questions reading={reading} />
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
            <p className="note">Tocca una parola o un ideogramma nel testo.</p>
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
  const char = token.chars[active]!
  const info = kanjiInfo(char.char)
  const whole = token.chars.some((c) => !c.kana)
  const withRomaji = (list: string[]) => list.map((r) => r.replace('.', '')).map((r) => `${r} (${toRomaji(r)})`).join('、')
  return (
    <>
      <div className="lookup-word">
        <p><b lang="ja">{bare(token.text)}</b> <span lang="ja">{token.kana !== bare(token.text) && token.kana}</span></p>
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
          <b lang="ja">{char.char}</b> {info.it}.{' '}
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
              {answers[i] !== undefined && (o === q.options[0] ? <Icon name="check" /> : o === answers[i] && <Icon name="close" />)}
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
