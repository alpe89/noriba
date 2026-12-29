import { createRoot } from 'react-dom/client'
import { createDexieStore } from './adapters/dexie-store.ts'
import { createFsrsScheduler } from './adapters/fsrs-scheduler.ts'
import { createMemoryStore } from './adapters/memory-store.ts'
import { createWebRecognizer } from './adapters/web-recognizer.ts'
import { createWebSpeaker } from './adapters/web-speaker.ts'
import { StudyService } from './application/study-service.ts'
import { App } from './ui/App.tsx'
import { AppContext } from './ui/context.ts'
import './ui/styles/index.css'

// Composition root: l'unico punto che conosce gli adapter concreti.
async function start() {
  let persistent = true
  const store = await createDexieStore().catch(() => {
    persistent = false
    return createMemoryStore()
  })
  const service = new StudyService(store, createFsrsScheduler())
  await service.init()
  // Chiede al browser di non cancellare i progressi quando libera spazio.
  navigator.storage?.persist?.().catch(() => {})
  createRoot(document.getElementById('root')!).render(
    <AppContext value={{ service, speaker: createWebSpeaker(() => service.getSnapshot().settings.voice), recognizer: createWebRecognizer(), persistent }}>
      <App />
    </AppContext>,
  )
}

start()
