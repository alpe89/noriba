import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import type { Course, CourseId } from '../domain/course.ts'
import type { StudyService } from '../application/study-service.ts'
import type { SyncService } from '../application/sync-service.ts'
import type { Recognizer, Speaker, User } from '../ports/index.ts'

export interface AccountAccess {
  user: User | undefined
  /** Perché l'ultimo tentativo di accesso non è riuscito. */
  error: string | undefined
  sync: SyncService
  signIn: () => Promise<void>
  signOut: () => Promise<void>
}

interface AppServices {
  service: StudyService
  speaker: Speaker
  recognizer: Recognizer
  course: Course
  /** Passa a un'altra lingua e riapre l'app. */
  changeCourse: (id: CourseId) => void
  /** false se il browser nega IndexedDB: i progressi si perdono chiudendo. */
  persistent: boolean
  /** Manca dove l'accesso non è possibile, come nell'anteprima. */
  account: AccountAccess | undefined
}

export const AppContext = createContext<AppServices | null>(null)

export function useApp() {
  const app = useContext(AppContext)
  if (!app) throw new Error('AppContext mancante')
  const snapshot = useSyncExternalStore(app.service.subscribe, app.service.getSnapshot)
  return { ...app, ...snapshot }
}

export function useVoice(): boolean | undefined {
  const { speaker } = useApp()
  const [ok, setOk] = useState<boolean>()
  useEffect(() => {
    let live = true
    speaker.available().then((v) => live && setOk(v))
    return () => {
      live = false
    }
  }, [speaker])
  return ok
}
