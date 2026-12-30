import type { Deck, Dialogue, Lesson, PhraseItem, Reading, VocabItem } from './types.ts'

export type CourseId = 'ja' | 'en'

/** Tutto ciò che distingue una lingua dall'altra. L'app non conosce altro dei contenuti. */
export interface Course {
  id: CourseId
  name: string
  /** Dove porta il percorso: JLPT N5, C2. */
  goal: string
  /** Tratti del percorso non ancora scritti, da dichiarare sulla mappa. */
  upcoming?: string[]
  /** La lingua ha una scrittura sua, da leggere, traslitterare e scrivere a mano. */
  script: boolean
  decks: Deck[]
  lessons: Lesson[]
  phrases: PhraseItem[]
  dialogues: Dialogue[]
  readings: Reading[]
  vocab: VocabItem[]
}
