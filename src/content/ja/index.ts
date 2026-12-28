import type { Deck, DeckId, Dialogue, KanaItem, KanjiItem, Lesson, PhraseItem, VocabItem } from '../../domain/types.ts'
import { hiragana, katakana } from './kana.ts'
import dialoguesData from './generated/dialogues.json'
import kanjiData from './generated/kanji.json'
import lessonsData from './generated/lessons.json'
import phrasesData from './generated/phrases.json'
import strokesData from './generated/strokes.json'
import vocabData from './generated/vocab.json'

const strokeMap = strokesData as Record<string, string[]>

/** Tracciati dei tratti, uno per carattere: le combinazioni come きゃ usano ゃ in piccolo e non li hanno. */
export const strokesOf = (char: string): string[] | undefined => strokeMap[char]

const kana = (deck: DeckId, source: typeof hiragana, requires: DeckId[]): KanaItem[] =>
  source.map((k) => ({ ...k, kind: 'kana', deck, requires, id: `ja:${deck}:${k.char}` }))

const vocab: VocabItem[] = vocabData.map((v) => ({
  ...v,
  kind: 'vocab',
  deck: 'vocab',
  requires: /[ァ-ヶ]/.test(v.reading) ? ['hiragana', 'katakana'] : ['hiragana'],
}))

const kanji: KanjiItem[] = kanjiData.map((k) => ({
  ...k,
  kind: 'kanji',
  deck: 'kanji',
  // Le letture on si scrivono in katakana.
  requires: ['hiragana', 'katakana'],
}))

export const lessons: Lesson[] = lessonsData
export const dialogues: Dialogue[] = dialoguesData

// Nessun prerequisito: si parla dal primo giorno, con l'aiuto del romaji.
export const phrases: PhraseItem[] = phrasesData.map((p) => ({ ...p, kind: 'phrase', deck: 'phrases', requires: [] }))

export const decks: Deck[] = [
  { id: 'phrases', name: 'Frasi', native: 'かいわ', romaji: 'kaiwa', weight: 1, items: phrases },
  { id: 'hiragana', name: 'Hiragana', native: 'ひらがな', romaji: 'hiragana', weight: 2, items: kana('hiragana', hiragana, []) },
  { id: 'katakana', name: 'Katakana', native: 'カタカナ', romaji: 'katakana', weight: 2, items: kana('katakana', katakana, ['hiragana']) },
  { id: 'vocab', name: 'Vocaboli', native: 'たんご', romaji: 'tango', weight: 2, items: vocab },
  { id: 'kanji', name: 'Kanji', native: 'かんじ', romaji: 'kanji', weight: 1, items: kanji },
]

export const allVocab = vocab
