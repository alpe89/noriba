import { useMemo, useState } from 'react'
import { lessons, phrases } from '../content/ja/index.ts'
import { isPhraseCorrect, phraseTiles } from '../domain/answer.ts'
import type { PhraseItem, Token } from '../domain/types.ts'
import { useApp } from './context.ts'

/** Parola per parola, con la grammatica della lezione. */
export function PhraseNotes({ item, open }: { item: PhraseItem; open: boolean }) {
  const lesson = lessons.find((l) => l.id === item.lesson)!
  return (
    <div className="phrase-notes">
      <ul className="gloss">
        {item.tokens.map((t, i) => (
          <li key={i}><b lang="ja">{t.text}</b><span>{t.gloss}</span></li>
        ))}
      </ul>
      <details open={open}>
        <summary>Grammatica: {lesson.title}</summary>
        {lesson.grammar.map((g) => <p key={g.title}><b>{g.title}.</b> {g.text}</p>)}
      </details>
    </div>
  )
}

/** Si compone la frase toccando le parole nell'ordine giusto. */
export function PhraseBuilder({ item, onCheck }: { item: PhraseItem; onCheck: (correct: boolean) => void }) {
  const { settings } = useApp()
  const tiles = useMemo(() => phraseTiles(item, phrases), [item])
  const [picked, setPicked] = useState<number[]>([])
  const tile = (t: Token) => (
    <>
      <span lang="ja">{t.text}</span>
      <small lang={settings.showRomaji ? undefined : 'ja'}>{settings.showRomaji ? t.romaji : t.kana}</small>
    </>
  )
  return (
    <div className="builder">
      <p className="ask">Componi la frase</p>
      <div className="slots" aria-label="La tua frase">
        {picked.map((i) => (
          <button type="button" key={i} onClick={() => setPicked(picked.filter((p) => p !== i))}>{tile(tiles[i]!)}</button>
        ))}
      </div>
      <div className="tiles-pick" aria-label="Parole disponibili">
        {tiles.map((t, i) => (
          <button type="button" key={i} disabled={picked.includes(i)} onClick={() => setPicked([...picked, i])}>{tile(t)}</button>
        ))}
      </div>
      <div className="pair">
        <button type="button" className="secondary" onClick={() => onCheck(false)}>Non lo so</button>
        <button
          type="button" className="primary" disabled={!picked.length}
          onClick={() => onCheck(isPhraseCorrect(item, picked.map((i) => tiles[i]!)))}
        >
          Controlla
        </button>
      </div>
    </div>
  )
}
