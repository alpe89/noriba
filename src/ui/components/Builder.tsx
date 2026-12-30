import type { ReactNode } from 'react'
import type { Token } from '../../domain/types.ts'
import { useApp } from '../context.ts'
import { Icon } from './Icon.tsx'

export function Verdict({ ok, children }: { ok: boolean | undefined; children: ReactNode }) {
  return (
    <p className="verdict" role="status" data-ok={ok}>
      {ok !== undefined && <><Icon name={ok ? 'check' : 'close'} /><span>{children}</span></>}
    </p>
  )
}

/** Compone una frase toccando le parole. */
export function Builder({ tiles, picked, onChange }: { tiles: Token[]; picked: number[]; onChange: (picked: number[]) => void }) {
  const { settings, course } = useApp()
  const tile = (t: Token) => !course.script ? <span lang={course.id}>{t.kana}</span> : (
    <>
      <span lang="ja">{t.text}</span>
      <small lang={settings.showRomaji ? 'ja-Latn' : 'ja'}>{settings.showRomaji ? t.romaji : t.kana}</small>
    </>
  )
  return (
    <div className="builder">
      <div className="slots" role="group" aria-label="La tua frase">
        {picked.length === 0 && <p>Tocca le parole nell’ordine giusto</p>}
        {picked.map((i) => (
          <button type="button" key={i} onClick={() => onChange(picked.filter((p) => p !== i))}>{tile(tiles[i]!)}</button>
        ))}
      </div>
      <div className="tiles-pick" role="group" aria-label="Parole disponibili">
        {tiles.map((t, i) => (
          <button type="button" key={i} disabled={picked.includes(i)} onClick={() => onChange([...picked, i])}>{tile(t)}</button>
        ))}
      </div>
    </div>
  )
}
