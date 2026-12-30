import { COURSES } from '../../content/courses.ts'
import type { CourseId } from '../../domain/course.ts'
import { Icon } from '../components/Icon.tsx'

/** Prima apertura: si sceglie la lingua, poi si parte. */
export function ChooseCourse({ onChoose }: { onChoose: (id: CourseId) => void }) {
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
    </main>
  )
}
