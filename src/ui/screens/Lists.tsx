import { useState } from 'react'
import { kanaRows, toKatakana } from '../../content/ja/kana.ts'
import { spokenWord } from '../../domain/answer.ts'
import { memoryOf, type Memory } from '../../domain/route.ts'
import type { DeckId, KanaItem, StudyItem } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { Native } from '../components/Native.tsx'
import { PageHead } from '../components/layout.tsx'
import { MEMORY_LABEL, MemoryMark, StationCode } from '../components/rail.tsx'
import { useApp } from '../context.ts'

const searchText = (i: StudyItem) =>
  i.kind === 'kana' ? `${i.char} ${i.accepted.join(' ')}`
  : i.kind === 'vocab' ? `${i.word} ${i.reading} ${i.it}`
  : i.kind === 'phrase' ? i.it
  : `${i.char} ${i.it} ${i.on.join(' ')} ${i.kun.join(' ').replaceAll('.', '')}`

const spoken = (i: StudyItem) =>
  i.kind === 'vocab' ? spokenWord(i) : i.kind === 'phrase' ? i.it : i.char

/** Le cinque colonne a, i, u, e, o: le righe や e わ lasciano vuoti i posti che non esistono. */
const place = (chars: string[]): (string | undefined)[] =>
  chars[0] === 'や' ? ['や', undefined, 'ゆ', undefined, 'よ'] : chars

const base = kanaRows.slice(0, 9).map((r) => place(r.chars))
const SECTIONS = [
  { title: 'Suoni base', native: '五十音', columns: 5, rows: [...base, ['わ', undefined, undefined, undefined, 'を'], ['ん', undefined, undefined, undefined, undefined]] },
  { title: 'Dakuten', native: '濁音', columns: 5, rows: kanaRows.slice(10, 14).map((r) => r.chars) },
  { title: 'Handakuten', native: '半濁音', columns: 5, rows: kanaRows.slice(14, 15).map((r) => r.chars) },
  { title: 'Combinazioni yōon', native: '拗音', columns: 3, rows: kanaRows.slice(15).map((r) => r.chars) },
]

export function Lists() {
  const { cards, settings, speaker, course } = useApp()
  const lists = course.decks.filter((d) => d.id !== 'phrases')
  const [deckId, setDeckId] = useState<DeckId>(lists[0]!.id)
  const [query, setQuery] = useState('')
  const deck = lists.find((d) => d.id === deckId)!
  const q = query.trim().toLowerCase()
  const items = q ? deck.items.filter((i) => searchText(i).toLowerCase().includes(q)) : deck.items
  const memory = (i: StudyItem) => memoryOf(i.id, cards)
  const count = (m: Memory) => deck.items.filter((i) => memory(i) === m).length
  const isKana = deckId === 'hiragana' || deckId === 'katakana'

  const kanaTile = (i: KanaItem) => (
    <button type="button" key={i.id} data-memory={memory(i)} onClick={() => speaker.speak(i.char)} aria-label={`${i.char}, ${i.romaji}, ${MEMORY_LABEL[memory(i)]}. Ascolta`}>
      <b lang="ja">{i.char}</b>
      <span>{i.romaji}</span>
      <MemoryMark memory={memory(i)} />
    </button>
  )
  const byChar = new Map(deck.items.flatMap((i) => (i.kind === 'kana' ? [[i.char, i] as const] : [])))
  const cell = (char: string | undefined, key: string) => {
    const item = char && byChar.get(deckId === 'katakana' ? toKatakana(char) : char)
    return item ? kanaTile(item) : <span key={key} className="gap" aria-hidden="true" />
  }

  return (
    <div className="lists" data-line={deckId}>
      <PageHead native="一覧" title="Elenchi" />
      <div className="picker" role="group" aria-label="Categoria">
        {lists.map((d) => (
          <button type="button" key={d.id} data-line={d.id} aria-pressed={d.id === deckId} onClick={() => setDeckId(d.id)}>
            <StationCode code={d.code} line={d.id} size="s" />
            {d.name}
          </button>
        ))}
      </div>
      <div className="search">
        <label htmlFor="cerca">Cerca in {course.name.toLowerCase()} o in italiano</label>
        <Icon name="search" />
        <input id="cerca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
      </div>
      <ul className="legend">
        {(['new', 'learning', 'solid'] as const).map((m) => (
          <li key={m}><MemoryMark memory={m} />{MEMORY_LABEL[m]} <span className="count">{count(m)}</span></li>
        ))}
      </ul>
      {settings.knownDecks.includes(deckId) && <p className="note">Hai segnato questa linea come già nota: le sue carte non entrano nello studio.</p>}
      <p className="note" role="status">{q ? `${items.length} risultati. ` : ''}Tocca una voce per ascoltarla.</p>
      {course.script && <a className="side-link" href={`#scrittura-${deckId}`}>
        <Native hidden>書取</Native>
        <span><b>Scrivi a mano</b><span>{deckId === 'vocab' ? 'Le parole, in kana' : `${deck.name}, tratto per tratto`}</span></span>
        <Icon name="next" />
      </a>}

      {isKana && !q && SECTIONS.map((s) => (
        <section key={s.title}>
          <h2><span lang="ja">{s.native}</span> {s.title}</h2>
          <div className="kana-grid" data-columns={s.columns}>
            {s.rows.flatMap((row, r) => row.map((c, i) => cell(c, `${r}-${i}`)))}
          </div>
        </section>
      ))}
      {isKana && q && <div className="kana-grid" data-columns={5}>{items.map((i) => i.kind === 'kana' && kanaTile(i))}</div>}
      {!isKana && (
        <table className="entries">
          <thead>
            <tr>
              <th scope="col">{deckId === 'kanji' ? 'Kanji' : 'Parola'}</th>
              <th scope="col">{course.script ? 'Lettura' : 'Pronuncia'}</th>
              <th scope="col">Significato</th>
              <th scope="col"><span className="sr">Stato</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (i.kind === 'vocab' || i.kind === 'kanji') && (
              <tr key={i.id} onClick={() => speaker.speak(spoken(i))}>
                <th scope="row">
                  <button type="button" lang={course.id} aria-label={`${i.kind === 'vocab' ? i.word : i.char}, ascolta`}>{i.kind === 'vocab' ? i.word : i.char}</button>
                </th>
                <td lang={course.id}>
                  {i.kind === 'vocab' ? (course.script || i.reading !== i.word) && i.reading : <><span>{i.on.join('、')}</span>{i.kun.length > 0 && <span>{i.kun.join('、')}</span>}</>}
                </td>
                <td>{i.it}</td>
                <td><MemoryMark memory={memory(i)} /><span className="sr">{MEMORY_LABEL[memory(i)]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
