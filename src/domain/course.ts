import type { Deck, Dialogue, Lesson, PhraseItem, Reading, VocabItem } from './types.ts'

export type CourseId = 'ja' | 'en'

/** Tutto ciò che distingue una lingua dall'altra. L'app non conosce altro dei contenuti. */
export interface Course {
  id: CourseId
  name: string
  decks: Deck[]
  lessons: Lesson[]
  phrases: PhraseItem[]
  dialogues: Dialogue[]
  readings: Reading[]
  vocab: VocabItem[]
}
