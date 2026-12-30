import { Fragment, type CSSProperties } from 'react'
import { plainText } from '../../domain/answer.ts'
import type { Token } from '../../domain/types.ts'
import { useApp } from '../context.ts'

const KANJI = /\p{Script=Han}/u
const JAPANESE_RUN = /([\u3005-\u30ff\u3400-\u9fff～]+)/

export const isKanji = (c: string) => KANJI.test(c)
export { plainText } from '../../domain/answer.ts'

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

/** La lingua studiata in grande, ridotta quanto basta per stare su una riga. */
export function Display({ children, max, as: Tag = 'span' }: { children: string; max: number; as?: 'h1' | 'span' }) {
  const { course } = useApp()
  const style = { '--n': course.script ? [...children].length : Math.ceil(children.length * 0.62), '--max': `${max}px` } as CSSProperties
  return (
    <span className="fit">
      <Tag lang={course.id} className="display" style={style}>{children}</Tag>
    </span>
  )
}

/** Una frase con la lettura sopra i kanji e, se attivo, il romaji sotto. */
export function Japanese({ tokens, romaji = true }: { tokens: Token[]; romaji?: boolean }) {
  const { settings, course } = useApp()
  if (!course.script) return <span className="japanese"><span lang={course.id}>{plainText(tokens)}</span></span>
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
