import type { Deck, DeckId, KanaItem, KanjiItem, VocabItem } from '../../domain/types.ts'
import { hiragana, katakana } from './kana.ts'
import kanjiData from './generated/kanji.json'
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

export const decks: Deck[] = [
  { id: 'hiragana', name: 'Hiragana', native: 'ひらがな', romaji: 'hiragana', items: kana('hiragana', hiragana, []) },
  { id: 'katakana', name: 'Katakana', native: 'カタカナ', romaji: 'katakana', items: kana('katakana', katakana, ['hiragana']) },
  { id: 'vocab', name: 'Vocaboli', native: 'たんご', romaji: 'tango', items: vocab },
  { id: 'kanji', name: 'Kanji', native: 'かんじ', romaji: 'kanji', items: kanji },
]

export const allVocab = vocab
