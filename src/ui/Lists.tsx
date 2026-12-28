import { useState } from 'react'
import { decks } from '../content/ja/index.ts'
import type { DeckId, StudyItem } from '../domain/types.ts'
import { useApp } from './context.ts'

const text = (i: StudyItem) =>
  i.kind === 'kana' ? `${i.char} ${i.accepted.join(' ')}`
  : i.kind === 'vocab' ? `${i.word} ${i.reading} ${i.it}`
  : i.kind === 'phrase' ? i.it
  : `${i.char} ${i.it} ${i.on.join(' ')} ${i.kun.join(' ').replaceAll('.', '')}`

export function Lists() {
  const { cards, speaker } = useApp()
  const [deckId, setDeckId] = useState<DeckId>('hiragana')
  const [query, setQuery] = useState('')
  const lists = decks.filter((d) => d.id !== 'phrases')
  const deck = lists.find((d) => d.id === deckId)!
  const q = query.trim().toLowerCase()
  const items = q ? deck.items.filter((i) => text(i).toLowerCase().includes(q)) : deck.items
  return (
    <div className="wrap page">
      <h1>Elenchi</h1>
      <div className="chips" role="group" aria-label="Mazzo">
        {lists.map((d) => (
          <button type="button" key={d.id} data-line={d.id} aria-pressed={d.id === deckId} onClick={() => setDeckId(d.id)}>
            {d.name}
          </button>
        ))}
      </div>
      <label htmlFor="cerca">Cerca in giapponese o in italiano</label>
      <input id="cerca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p className="note">{items.length} voci. Tocca per ascoltare; la sottolineatura indica quelle già viste.</p>
      {deckId === 'vocab' ? (
        <ul className="words" data-line={deckId}>
          {items.map((i) => i.kind === 'vocab' && (
            <li key={i.id}>
              <button type="button" data-seen={cards.has(i.id) || undefined} onClick={() => speaker.speak(i.reading.split('・')[0]!.replace('～', ''))}>
                <b lang="ja">{i.word}</b>
                <span lang="ja">{i.reading !== i.word && i.reading}</span>
                <em>{i.it}</em>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="tiles" data-line={deckId}>
          {items.map((i) => (i.kind === 'kana' || i.kind === 'kanji') && (
            <li key={i.id}>
              <button type="button" data-seen={cards.has(i.id) || undefined} onClick={() => speaker.speak(i.char)}>
                <b lang="ja">{i.char}</b>
                <span>{i.kind === 'kana' ? i.romaji : i.it}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
