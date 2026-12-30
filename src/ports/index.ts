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
}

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
