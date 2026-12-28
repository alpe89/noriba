import type { ReactNode } from 'react'
import type { DeckId } from '../domain/types.ts'

interface Props {
  deck: DeckId
  children: ReactNode
  left?: ReactNode
  right?: ReactNode
}

/** Il cartello di stazione (駅名標): nome al centro, fascia della linea, fermate vicine sotto. */
export function Sign({ deck, children, left, right }: Props) {
  return (
    <section className="sign" data-line={deck}>
      <div className="sign-name">{children}</div>
      <div className="sign-band" aria-hidden="true"><i /></div>
      <div className="sign-ends">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </section>
  )
}
