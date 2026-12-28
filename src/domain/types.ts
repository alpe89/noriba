export type DeckId = 'hiragana' | 'katakana' | 'vocab' | 'kanji'

interface BaseItem {
  id: string
  deck: DeckId
  /** Mazzi da avere già visto prima di incontrare questa carta. */
  requires: DeckId[]
}

export interface KanaItem extends BaseItem {
  kind: 'kana'
  char: string
  romaji: string
  accepted: string[]
}

export interface VocabItem extends BaseItem {
  kind: 'vocab'
  word: string
  reading: string
  it: string
  theme: string
}

export interface KanjiItem extends BaseItem {
  kind: 'kanji'
  char: string
  it: string
  on: string[]
  kun: string[]
  examples: { word: string; reading: string; it: string }[]
}

export type StudyItem = KanaItem | VocabItem | KanjiItem

export interface Deck {
  id: DeckId
  name: string
  native: string
  romaji: string
  items: StudyItem[]
}

/** Memoria di una carta. Le date sono epoch in millisecondi, così lo stato è JSON puro. */
export interface CardState {
  id: string
  introducedAt: number
  due: number
  stability: number
  difficulty: number
  scheduledDays: number
  learningSteps: number
  reps: number
  lapses: number
  phase: 'learning' | 'review' | 'relearning'
  lastReview: number
}

export type Grade = 'again' | 'hard' | 'good' | 'easy'

export interface ReviewEntry {
  id: string
  cardId: string
  grade: Grade
  at: number
}

export interface Settings {
  newPerDay: number
  knownDecks: DeckId[]
  showReading: boolean
  autoSpeak: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 15,
  knownDecks: [],
  showReading: true,
  autoSpeak: true,
}
