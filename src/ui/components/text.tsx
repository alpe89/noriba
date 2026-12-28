import { Fragment, type CSSProperties } from 'react'
import type { Token } from '../../domain/types.ts'
import { useApp } from '../context.ts'

const KANJI = /\p{Script=Han}/u
const JAPANESE_RUN = /([\u3005-\u30ff\u3400-\u9fff～]+)/

export const isKanji = (c: string) => KANJI.test(c)
export const plainText = (tokens: Token[]) => tokens.map((t) => t.text).join('')

export const romajiOf = (tokens: Token[]) => tokens.map((t) => t.romaji).join(' ')

/** Testo italiano che contiene parole giapponesi: ogni tratto giapponese dichiara la sua lingua. */
export function Mixed({ children }: { children: string }) {
  return (
    <>
      {children.split(JAPANESE_RUN).map((part, i) =>
        i % 2 ? <span lang="ja" key={i}>{part}</span> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  )
}

/** Giapponese in grande, ridotto quanto basta per stare su una riga. */
export function Display({ children, max, as: Tag = 'span' }: { children: string; max: number; as?: 'h1' | 'span' }) {
  const style = { '--n': [...children].length, '--max': `${max}px` } as CSSProperties
  return (
    <span className="fit">
      <Tag lang="ja" className="display" style={style}>{children}</Tag>
    </span>
  )
}

/** Una frase con la lettura sopra i kanji e, se attivo, il romaji sotto. */
export function Japanese({ tokens, romaji = true }: { tokens: Token[]; romaji?: boolean }) {
  const { settings } = useApp()
  return (
    <span className="japanese">
      <span lang="ja">
        {tokens.map((t, i) => (
          <span className="token" key={i}>
            {isKanji(t.text) ? <ruby>{t.text}<rt>{t.kana}</rt></ruby> : t.text}
          </span>
        ))}
      </span>
      {romaji && settings.showRomaji && <span className="romaji" lang="ja-Latn">{romajiOf(tokens)}</span>}
    </span>
  )
}
