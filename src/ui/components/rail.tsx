import type { CSSProperties, ReactNode } from 'react'
import type { Memory, Station } from '../../domain/route.ts'
import type { DeckId } from '../../domain/types.ts'
import { Icon } from './Icon.tsx'
import { Mixed } from './text.tsx'

export type LineColor = DeckId | 'neutral'

/** Il codice di stazione: lettera della linea e numero, nel colore della linea. */
export function StationCode({ code, line, size = 'm' }: { code: string; line: LineColor; size?: 's' | 'm' | 'l' }) {
  // Una linea è una lettera (F01) o un livello (A2-01).
  const [, name, number] = code.match(/^([A-Z]\d(?=-|$)|[A-Z])-?(.*)$/)!
  return (
    <span className="code" data-line={line} data-size={size}>
      <b>{name}</b>
      {number && <span>{number}</span>}
    </span>
  )
}

/** Tutte le stazioni di una linea: piene quelle fatte, cerchiata quella corrente, vuote le altre. */
export function StationTrack({ stations, line, label }: { stations: Station[]; line: LineColor; label: string }) {
  return (
    <span className="station-track" data-line={line} role="img" aria-label={label}>
      {stations.map((s) => <i key={s.code} data-state={s.state} />)}
    </span>
  )
}

/** Avanzamento di una sessione, di un dialogo o di un testo: un convoglio che percorre la tratta. */
export function ProgressTrack({ value, total, line, label }: { value: number; total: number; line: LineColor; label: string }) {
  const style = { '--p': total ? value / total : 0 } as CSSProperties
  return (
    <span
      className="progress" data-line={line} style={style}
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={value}
    >
      <i /><b />
    </span>
  )
}

export function MemoryMark({ memory }: { memory: Memory }) {
  return (
    <svg className="memory" viewBox="0 0 10 10" data-memory={memory} aria-hidden="true">
      <path className="box" d="M1 1h8v8H1z" />
      {memory === 'learning' && <path className="fill" d="M1 9V1l8 8z" />}
      {memory === 'solid' && <path className="fill" d="M1 1h8v8H1z" />}
    </svg>
  )
}
export const MEMORY_LABEL: Record<Memory, string> = { new: 'Mai vista', learning: 'In studio', solid: 'Consolidata' }

export interface RouteStop {
  href: string
  code: string
  title: ReactNode
  detail: string
  status: string
  state: 'done' | 'here' | 'ahead'
}

/** Un percorso di tappe numerate. Si può salire a qualunque fermata. */
export function RouteList({ stops, line }: { stops: RouteStop[]; line: LineColor }) {
  return (
    <ol className="route" data-line={line}>
      {stops.map((s) => (
        <li key={s.href} data-state={s.state}>
          <a href={s.href}>
            <span className="route-node" aria-hidden="true">{s.state === 'done' && <Icon name="check" />}</span>
            <span className="route-code">{s.code}</span>
            <span className="route-text">
              <b>{s.title}</b>
              <span><Mixed>{s.detail}</Mixed></span>
            </span>
            <span className="route-status">{s.status}</span>
          </a>
        </li>
      ))}
    </ol>
  )
}
