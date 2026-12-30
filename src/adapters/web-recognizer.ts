import type { CourseId } from '../domain/course.ts'
import type { Recognizer } from '../ports/index.ts'

/** Riconoscimento vocale del browser. L'audio passa dai server di Google o Apple. */
export function createWebRecognizer(course: CourseId): Recognizer {
  const w = typeof window === 'undefined' ? undefined : (window as any)
  // Le anteprime incorporate non danno accesso al microfono.
  const Api = import.meta.env.MODE === 'preview' ? undefined : (w?.SpeechRecognition ?? w?.webkitSpeechRecognition)
  let current: any
  return {
    available: Boolean(Api),
    listen(onVerifying) {
      current?.abort()
      return new Promise((resolve, reject) => {
        const session = new Api()
        current = session
        let heard = ''
        session.lang = course === 'ja' ? 'ja-JP' : 'en-US'
        session.interimResults = false
        session.maxAlternatives = 1
        session.onresult = (e: any) => {
          heard = Array.from(e.results, (r: any) => r[0].transcript).join('')
        }
        session.onspeechend = () => onVerifying?.()
        session.onerror = (e: any) => {
          if (e.error === 'no-speech' || e.error === 'aborted') resolve('')
          else if (e.error === 'not-allowed') reject(new Error('Il microfono è bloccato: consentilo nelle impostazioni del browser.'))
          else reject(new Error('Il riconoscimento vocale non è disponibile ora.'))
        }
        session.onend = () => resolve(heard)
        session.start()
      })
    },
    stop: () => current?.abort(),
  }
}
