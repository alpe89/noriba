import { useState } from 'react'
import { COURSES } from '../../content/courses.ts'
import type { CourseId } from '../../domain/course.ts'
import type { User } from '../../ports/index.ts'
import { SignInButton } from '../components/AccountSection.tsx'

interface Props {
  initial: CourseId
  /** Chi ha già fatto l'accesso ma non ha ancora scelto la lingua. */
  user: User | undefined
  error: string | undefined
  /** Manca dove l'accesso non è possibile, come nell'anteprima. */
  signIn: (() => Promise<void>) | undefined
  onPick: (id: CourseId) => void
  onStart: () => void
}

/** L'ingresso per chi non è collegato: si sceglie la lingua, poi si accede o si prosegue senza account. */
export function Welcome({ initial, user, error, signIn, onPick, onStart }: Props) {
  const [picked, setPicked] = useState(initial)
  const pick = (id: CourseId) => {
    setPicked(id)
    onPick(id)
  }
  const asks = signIn && !user
  return (
    <main className="page choose">
      <p className="wordmark"><b>Noriba</b> <span lang="ja">乗り場</span></p>
      <h1 id="lingua" tabIndex={-1}>{user && `Ciao, ${firstName(user)}. `}Che lingua vuoi studiare?</h1>
      <div className="choose-list" role="group" aria-labelledby="lingua">
        {COURSES.map((c) => (
          <button type="button" key={c.id} className="side-link" aria-pressed={c.id === picked} onClick={() => pick(c.id)}>
            <span lang={c.id} aria-hidden="true">{c.native}</span>
            <span><b>{c.name}</b><span>{c.about}</span></span>
          </button>
        ))}
      </div>
      <p className="note">Puoi cambiare quando vuoi dalle opzioni. Ogni lingua tiene i suoi progressi.</p>
      <section>
        {asks ? (
          <>
            <SignInButton signIn={signIn} error={error} />
            <button type="button" className="secondary" onClick={onStart}>Continua senza account</button>
            <p className="note">Con l’account ritrovi i progressi su telefono e computer. Possono entrare solo le persone invitate.</p>
          </>
        ) : <button type="button" className="primary" onClick={onStart}>Inizia</button>}
      </section>
    </main>
  )
}

export const firstName = ({ name, email }: User) => name.trim().split(/\s+/)[0] || email.split('@')[0]!
