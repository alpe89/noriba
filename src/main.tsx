import { createRoot } from 'react-dom/client'
import { forgetUser, rememberedUser, rememberUser, storeOwner } from './adapters/account-memory.ts'
import { readCourseChoice, saveCourseChoice, storeName } from './adapters/course-choice.ts'
import { createDexieStore } from './adapters/dexie-store.ts'
import { createFsrsScheduler } from './adapters/fsrs-scheduler.ts'
import { createMemoryStore } from './adapters/memory-store.ts'
import { createNeon } from './adapters/neon.ts'
import { createWebRecognizer } from './adapters/web-recognizer.ts'
import { createWebSpeaker } from './adapters/web-speaker.ts'
import { StudyService } from './application/study-service.ts'
import { SyncService } from './application/sync-service.ts'
import { COURSES } from './content/courses.ts'
import type { CourseId } from './domain/course.ts'
import { App } from './ui/App.tsx'
import { AppContext } from './ui/context.ts'
import { ChooseCourse } from './ui/screens/ChooseCourse.tsx'
import './ui/styles/index.css'

// Composition root: l'unico punto che conosce gli adapter concreti.
const root = createRoot(document.getElementById('root')!)
const neon = createNeon()
/** L'anteprima è un file solo, senza il dominio da cui passa l'accesso. */
const hasAccounts = import.meta.env.MODE !== 'preview'

const signOut = async () => {
  await neon.account.signOut()
  forgetUser()
  location.reload()
}

async function openStore(id: CourseId) {
  let persistent = true
  const store = await createDexieStore(storeName(id, storeOwner())).catch(() => {
    persistent = false
    return createMemoryStore()
  })
  return { store, persistent }
}

async function start(id: CourseId, accountError?: string) {
  // La segnaletica cambia con la lingua: ferrovie giapponesi o metropolitana di New York.
  document.documentElement.dataset.course = id
  const loadCourse = COURSES.find((c) => c.id === id)!.load()
  const { store, persistent } = await openStore(id)
  const service = new StudyService(store, createFsrsScheduler(), Date.now, id)
  const [course] = await Promise.all([loadCourse, service.init()])
  const user = hasAccounts ? rememberedUser() : undefined
  const sync = new SyncService(service, store, user && neon.remote, id)
  await sync.start()
  if (user) keepInSync(sync)
  // Chiede al browser di non cancellare i progressi quando libera spazio.
  navigator.storage?.persist?.().catch(() => {})
  const changeCourse = (next: CourseId) => {
    saveCourseChoice(next)
    location.hash = 'oggi'
    location.reload()
  }
  root.render(
    <AppContext
      value={{
        service, course, changeCourse, persistent, recognizer: createWebRecognizer(id),
        account: hasAccounts ? { user, error: accountError, sync, signIn: neon.account.signIn, signOut } : undefined,
        speaker: createWebSpeaker(id, () => service.getSnapshot().settings.voice),
      }}
    >
      <App />
    </AppContext>,
  )
}

/** Appena si apre, quando torna la rete e quando si lascia o si riprende l'app. */
function keepInSync(sync: SyncService) {
  void sync.sync()
  window.addEventListener('online', () => void sync.sync())
  document.addEventListener('visibilitychange', () => void sync.sync())
}

async function open() {
  const signedIn = hasAccounts ? await neon.completeSignIn() : undefined
  if (signedIn?.user) rememberUser(signedIn.user)
  // Al ritorno da Google si vede subito com'è andata.
  if (signedIn && readCourseChoice()) location.hash = 'opzioni'
  const chosen = readCourseChoice()
  if (chosen) return start(chosen, signedIn?.error)
  // Chi usava l'app quando c'era solo il giapponese non deve scegliere niente.
  const { store } = await openStore('ja')
  const { cards, settings } = await store.load()
  if (cards.length || settings) return start('ja')
  root.render(<ChooseCourse user={rememberedUser()} error={signedIn?.error}
    signIn={hasAccounts ? neon.account.signIn : undefined} onChoose={(id) => { saveCourseChoice(id); start(id) }} />)
}

open()
