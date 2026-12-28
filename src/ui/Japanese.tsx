import type { Token } from '../domain/types.ts'
import { useApp } from './context.ts'

const isKanji = /\p{Script=Han}/u

export const plainText = (tokens: Token[]) => tokens.map((t) => t.text).join('')

/** Una frase con la lettura sopra i kanji e, se attivo, il romaji sotto. */
export function Japanese({ tokens }: { tokens: Token[] }) {
  const { settings } = useApp()
  return (
    <span className="japanese">
      <span lang="ja">
        {tokens.map((t, i) => (
          <span className="token" key={i}>
            {isKanji.test(t.text) ? <ruby>{t.text}<rt>{t.kana}</rt></ruby> : t.text}
          </span>
        ))}
      </span>
      {settings.showRomaji && <small>{tokens.map((t) => t.romaji).join(' ')}</small>}
    </span>
  )
}
