import type { Deck, DeckId, Dialogue, KanaItem, KanjiItem, Lesson, PhraseItem, Reading, StationInfo, StudyItem, VocabItem } from '../../domain/types.ts'
import { hiragana, kanaRows, katakana } from './kana.ts'
import dialoguesData from './generated/dialogues.json'
import glossaryData from './generated/glossary.json'
import kanjiData from './generated/kanji.json'
import lessonsData from './generated/lessons.json'
import phrasesData from './generated/phrases.json'
import readingsData from './generated/readings.json'
import vocabData from './generated/vocab.json'


/** Tracciati dei tratti, uno per carattere: le combinazioni come きゃ usano ゃ in piccolo e non li hanno. */
let strokes: Promise<Record<string, string[]>> | undefined
/** I tratti pesano quanto un quinto dell'app e servono solo per disegnare: si caricano a parte. */
export const loadStrokes = () => (strokes ??= import('./generated/strokes.json').then((m) => m.default as Record<string, string[]>))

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

const glossary = new Map(glossaryData.map((k) => [k.char, k]))
/** Significato e letture di un kanji, anche fuori dalla lista N5 se compare nei testi. */
export const kanjiInfo = (char: string) => glossary.get(char)

export const lessons: Lesson[] = lessonsData
export const readings: Reading[] = readingsData
export const dialogues: Dialogue[] = dialoguesData

// Nessun prerequisito: si parla dal primo giorno, con l'aiuto del romaji.
export const phrases: PhraseItem[] = phrasesData.map((p) => ({ ...p, kind: 'phrase', deck: 'phrases', requires: [] }))

/** Divide le carte in stazioni di `size` elementi. */
function chunk(items: StudyItem[], size: number, describe: (group: StudyItem[], from: number) => Omit<StationInfo, 'items'>) {
  const out: StationInfo[] = []
  for (let i = 0; i < items.length; i += size) {
    const group = items.slice(i, i + size)
    out.push({ ...describe(group, i + 1), items: group })
  }
  return out
}

function kanaStations(items: KanaItem[]): StationInfo[] {
  let at = 0
  return kanaRows.map(({ chars, first }) => {
    const group = items.slice(at, (at += chars.length))
    return { name: group.map((k) => k.char).join(''), label: `Riga ${first}`, items: group }
  })
}

const hiraganaItems = kana('hiragana', hiragana, [])
const katakanaItems = kana('katakana', katakana, ['hiragana'])

export const decks: Deck[] = [
  {
    id: 'phrases', code: 'F', name: 'Frasi', native: '会話', romaji: 'kaiwa', weight: 1, items: phrases,
    stations: lessons.map((l) => {
      const items = phrases.filter((p) => p.lesson === l.id)
      return { name: items[0]!.tokens[0]!.text, label: l.title, items }
    }),
  },
  {
    id: 'hiragana', code: 'H', name: 'Hiragana', native: 'ひらがな', romaji: 'hiragana', weight: 2,
    items: hiraganaItems, stations: kanaStations(hiraganaItems),
  },
  {
    id: 'katakana', code: 'K', name: 'Katakana', native: 'カタカナ', romaji: 'katakana', weight: 2,
    items: katakanaItems, stations: kanaStations(katakanaItems),
  },
  {
    id: 'vocab', code: 'V', name: 'Vocaboli', native: '単語', romaji: 'tango', weight: 2, items: vocab,
    stations: chunk(vocab, 20, (group, from) => ({
      name: (group[0] as VocabItem).word.replace('～', ''),
      label: `Parole ${from}–${from + group.length - 1}`,
    })),
  },
  {
    id: 'kanji', code: 'J', name: 'Kanji', native: '漢字', romaji: 'kanji', weight: 1, items: kanji,
    stations: chunk(kanji, 8, (group, from) => ({
      name: group.slice(0, 4).map((k) => (k as KanjiItem).char).join(''),
      label: `Kanji ${from}–${from + group.length - 1}`,
    })),
  },
]

export const allVocab = vocab
