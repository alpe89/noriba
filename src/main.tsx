import { createRoot } from 'react-dom/client'
import { readCourseChoice, saveCourseChoice, storeName } from './adapters/course-choice.ts'
import { createDexieStore } from './adapters/dexie-store.ts'
import { createFsrsScheduler } from './adapters/fsrs-scheduler.ts'
import { createMemoryStore } from './adapters/memory-store.ts'
import { createWebRecognizer } from './adapters/web-recognizer.ts'
import { createWebSpeaker } from './adapters/web-speaker.ts'
import { StudyService } from './application/study-service.ts'
import { COURSES } from './content/courses.ts'
import type { CourseId } from './domain/course.ts'
import { App } from './ui/App.tsx'
import { AppContext } from './ui/context.ts'
import { ChooseCourse } from './ui/screens/ChooseCourse.tsx'
import './ui/styles/index.css'

// Composition root: l'unico punto che conosce gli adapter concreti.
const root = createRoot(document.getElementById('root')!)

async function openStore(id: CourseId) {
  let persistent = true
  const store = await createDexieStore(storeName(id)).catch(() => {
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
        speaker: createWebSpeaker(id, () => service.getSnapshot().settings.voice),
      }}
    >
      <App />
    </AppContext>,
  )
}

async function open() {
  const chosen = readCourseChoice()
  if (chosen) return start(chosen)
  // Chi usava l'app quando c'era solo il giapponese non deve scegliere niente.
  const { store } = await openStore('ja')
  const { cards, settings } = await store.load()
  if (cards.length || settings) return start('ja')
  root.render(<ChooseCourse onChoose={(id) => { saveCourseChoice(id); start(id) }} />)
}

open()
