import { COURSES } from '../../content/courses.ts'
import type { CourseId } from '../../domain/course.ts'
import type { User } from '../../ports/index.ts'
import { SignInButton } from '../components/AccountSection.tsx'
import { Icon } from '../components/Icon.tsx'

interface Props {
  onChoose: (id: CourseId) => void
  user: User | undefined
  error: string | undefined
  signIn: (() => Promise<void>) | undefined
}

/** Prima apertura: si sceglie la lingua, poi si parte. */
export function ChooseCourse({ onChoose, user, error, signIn }: Props) {
  return (
    <main className="page choose">
      <p className="wordmark"><b>Noriba</b> <span lang="ja">乗り場</span></p>
      <h1 tabIndex={-1}>Che lingua vuoi studiare?</h1>
      <ul>
        {COURSES.map((c) => (
          <li key={c.id}>
            <button type="button" className="side-link" onClick={() => onChoose(c.id)}>
              <span lang={c.id} aria-hidden="true">{c.native}</span>
              <span><b>{c.name}</b><span>{c.about}</span></span>
              <Icon name="next" />
            </button>
          </li>
        ))}
      </ul>
      <p className="note">Puoi cambiare quando vuoi dalle opzioni. Ogni lingua tiene i suoi progressi.</p>
      {user ? <p role="status">Accesso fatto come {user.email}. Scegli la lingua e ritrovi i tuoi progressi.</p> : signIn && (
        <section>
          <h2>Hai già un account?</h2>
          <SignInButton signIn={signIn} error={error} />
        </section>
      )}
    </main>
  )
}
