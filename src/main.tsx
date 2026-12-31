import { createRoot } from 'react-dom/client'
import { continueAsGuest, forgetUser, isGuest, rememberedUser, rememberUser, storeOwner } from './adapters/account-memory.ts'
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
import { Welcome } from './ui/screens/Welcome.tsx'
import './ui/styles/index.css'

// Composition root: l'unico punto che conosce gli adapter concreti.
const root = createRoot(document.getElementById('root')!)
const neon = createNeon()
/** L'anteprima è un file solo, senza il dominio da cui passa l'accesso. */
const hasAccounts = import.meta.env.MODE !== 'preview'

const signOut = async () => {
  await neon.account.signOut()
  forgetUser()
  location.hash = 'oggi'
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

async function start(id: CourseId) {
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
        account: hasAccounts ? { user, sync, signIn: neon.account.signIn, signOut } : undefined,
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

function welcome(initial: CourseId, error?: string) {
  const pick = (id: CourseId) => {
    saveCourseChoice(id)
    document.documentElement.dataset.course = id
  }
  pick(initial)
  root.render(
    <Welcome
      initial={initial} user={rememberedUser()} error={error} onPick={pick}
      signIn={hasAccounts ? neon.account.signIn : undefined}
      onStart={() => { continueAsGuest(); start(readCourseChoice() ?? initial) }}
    />,
  )
}

async function open() {
  const signedIn = hasAccounts ? await neon.completeSignIn() : undefined
  if (signedIn?.user) rememberUser(signedIn.user)
  // Un link che porta a una lingua precisa apre subito quel corso.
  if (new URL(location.href).searchParams.has('corso')) continueAsGuest()
  const chosen = readCourseChoice()
  const inside = rememberedUser() || isGuest() || !hasAccounts
  if (chosen && inside && !signedIn?.error) return start(chosen)
  welcome(chosen ?? 'ja', signedIn?.error)
}

open()
