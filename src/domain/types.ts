export type Level = 'a2' | 'b1' | 'b2' | 'c1' | 'c2'
export type DeckId = 'phrases' | 'hiragana' | 'katakana' | 'vocab' | 'kanji' | Level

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
  /** Come si legge: kana in giapponese, alfabeto fonetico in inglese. Uguale a `word` se non serve. */
  reading: string
  it: string
  theme: string
  /** Se c'è, la carta chiede di completare questa frase con `answer`. */
  example?: { before: string; answer: string; after: string; it: string }
}

export interface KanjiItem extends BaseItem {
  kind: 'kanji'
  char: string
  it: string
  on: string[]
  kun: string[]
  examples: { word: string; reading: string; it: string }[]
}

/** Una parola di una frase. In inglese `romaji` è vuoto e `kana` è la parola senza maiuscola iniziale né punteggiatura. */
export interface Token {
  text: string
  kana: string
  romaji: string
  gloss?: string
}

export interface PhraseItem extends BaseItem {
  kind: 'phrase'
  lesson: string
  it: string
  tokens: Token[]
}

export type StudyItem = KanaItem | VocabItem | KanjiItem | PhraseItem

/** Un carattere dentro una parola. Senza `kana` la parola si legge solo tutta intera, come 明日. */
export interface ReadingChar {
  char: string
  kana?: string
  romaji?: string
}

export interface ReadingToken extends Token {
  chars: ReadingChar[]
}

export interface Reading {
  id: string
  title: string
  level: string
  heading: ReadingToken[]
  sentences: { it: string; tokens: ReadingToken[] }[]
  /** La prima opzione è quella giusta. */
  questions: { question: string; options: string[] }[]
}

export interface Lesson {
  id: string
  title: string
  goal: string
  /** Livello del Quadro europeo, per i corsi che ne hanno più di uno. */
  level?: string
  grammar: { title: string; text: string }[]
}

export interface Dialogue {
  id: string
  title: string
  scene: string
  lines: { mine: boolean; it: string; tokens: Token[] }[]
}

/** Una tappa della linea: un gruppo di carte consecutive del mazzo. */
export interface StationInfo {
  /** Nome in giapponese, preso dalle carte della stazione. */
  name: string
  label: string
  items: StudyItem[]
}

export interface Deck {
  /** Lettera della linea, usata nei codici di stazione. */
  code: string
  id: DeckId
  name: string
  native: string
  romaji: string
  /** Quante carte nuove prende a ogni giro, rispetto agli altri mazzi. */
  weight: number
  items: StudyItem[]
  stations: StationInfo[]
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
  /** Nome della voce scelta su questo dispositivo; null lascia scegliere all'app. */
  voice: string | null
  showRomaji: boolean
  /** Testi completati: ogni riga traslitterata e domande risolte. */
  readTexts: string[]
  /** Righe già traslitterate, come `testo:indice`. */
  transcribed: string[]
  doneDialogues: string[]
  /** Carte scritte a mano senza aiuti: caratteri e parole. */
  written: string[]
  /** Ultima lezione aperta, per riprendere da lì. */
  lastLesson: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 15,
  knownDecks: [],
  showReading: true,
  autoSpeak: true,
  voice: null,
  showRomaji: true,
  readTexts: [],
  transcribed: [],
  doneDialogues: [],
  written: [],
  lastLesson: null,
}
