import type { CourseId } from '../domain/course.ts'
import type { RemoteRow, SyncState } from '../domain/sync.ts'
import type { CardState, Grade, ReviewEntry, Settings } from '../domain/types.ts'

export interface Scheduler {
  /** `previous` è undefined la prima volta che si risponde alla carta. */
  review(id: string, previous: CardState | undefined, grade: Grade, now: number): CardState
}

export interface ReviewStore {
  load(): Promise<{ cards: CardState[]; settings: Settings | undefined }>
  saveReview(card: CardState, entry: ReviewEntry): Promise<void>
  undoReview(previous: CardState | undefined, entry: ReviewEntry): Promise<void>
  saveSettings(settings: Settings): Promise<void>
  allReviews(): Promise<ReviewEntry[]>
  importAll(cards: CardState[], reviews: ReviewEntry[]): Promise<void>
  removeCards(ids: string[]): Promise<void>
  loadSync(): Promise<SyncState | undefined>
  saveSync(state: SyncState): Promise<void>
}

export interface User {
  id: string
  email: string
  name: string
}

/** Chi sta usando l'app. */
export interface Account {
  /** Porta alla pagina di Google; al ritorno l'app si riapre. */
  signIn(): Promise<void>
  signOut(): Promise<void>
}

/** I progressi dell'utente collegato, conservati fuori dal dispositivo. */
export interface RemoteStore {
  /** Righe cambiate da `since` in poi, dalla più vecchia. */
  pull(course: CourseId, since: number): Promise<RemoteRow[]>
  push(course: CourseId, rows: Omit<RemoteRow, 'updated'>[]): Promise<void>
}

/** L'accesso è scaduto o è stato revocato: serve rientrare. */
export class SignedOutError extends Error {}

export interface Recognizer {
  readonly available: boolean
  /**
   * Ascolta una frase e restituisce la trascrizione, vuota se non ha sentito nulla.
   * `onVerifying` scatta quando la voce è finita e si attende il testo.
   */
  listen(onVerifying?: () => void): Promise<string>
  stop(): void
}

export interface SpeakerState {
  /** Il testo in riproduzione, se c'è. */
  playing: string | undefined
  /** Il dispositivo ha accettato la frase ma non l'ha pronunciata, nemmeno al secondo tentativo. */
  failed: boolean
}

export interface Speaker {
  /** false se il dispositivo non ha una voce nella lingua del corso. */
  available(): Promise<boolean>
  speak(text: string): void
  voiceName(): string | undefined
  /** Le voci adatte a studiare, dalla migliore. */
  voices(): string[]
  current(): SpeakerState
  /** Chiude l'avviso di voce non partita. */
  dismiss(): void
  subscribe(listener: () => void): () => void
}
