import type { Course } from '../../domain/course.ts'
import type { Deck, Dialogue, Lesson, Level, PhraseItem, Reading, VocabItem } from '../../domain/types.ts'
import dialoguesData from './generated/dialogues.json'
import lessonsData from './generated/lessons.json'
import phrasesData from './generated/phrases.json'
import readingsData from './generated/readings.json'
import vocabData from './generated/vocab.json'

/** I livelli del Quadro europeo. Quelli senza parole non compaiono ancora sulla mappa. */
const LEVELS: { id: Level; native: string }[] = [
  { id: 'a2', native: 'Elementary' },
  { id: 'b1', native: 'Intermediate' },
  { id: 'b2', native: 'Upper intermediate' },
  { id: 'c1', native: 'Advanced' },
  { id: 'c2', native: 'Proficiency' },
]

const STATION = 12

export const vocab: VocabItem[] = vocabData.map(({ level, ...v }) => ({
  ...v, kind: 'vocab', deck: level as Level, requires: [],
}))
export const lessons: Lesson[] = lessonsData
export const phrases: PhraseItem[] = phrasesData.map((p) => ({ ...p, kind: 'phrase', deck: 'phrases', requires: [] }))
export const dialogues: Dialogue[] = dialoguesData
export const readings: Reading[] = readingsData

const levels: Deck[] = LEVELS.flatMap(({ id, native }, i) => {
  // Un livello si apre quando quello prima è stato visto tutto, o segnato come già noto.
  const before = LEVELS[i - 1]
  const items = vocab.filter((v) => v.deck === id).map((v) => ({ ...v, requires: before ? [before.id] : [] }))
  if (!items.length) return []
  const stations = Array.from({ length: Math.ceil(items.length / STATION) }, (_, s) => {
    const group = items.slice(s * STATION, (s + 1) * STATION)
    return { name: group[0]!.word, label: `Parole ${s * STATION + 1}–${s * STATION + group.length}`, items: group }
  })
  const code = id.toUpperCase()
  return [{ id, code, name: `Parole ${code}`, native, romaji: '', weight: 2, items, stations }]
})

export const decks: Deck[] = [
  {
    id: 'phrases', code: 'F', name: 'Frasi', native: 'Sentences', romaji: '', weight: 1, items: phrases,
    stations: lessons.map((l) => ({ name: l.title, label: l.title, items: phrases.filter((p) => p.lesson === l.id) })),
  },
  ...levels,
]

export const course: Course = {
  id: 'en', name: 'Inglese', goal: 'C2', script: false, decks, lessons, phrases, dialogues, readings,
  upcoming: LEVELS.map((l) => l.id).filter((id) => !levels.some((d) => d.id === id)).map((id) => id.toUpperCase()),
  vocab: levels.flatMap((d) => d.items as VocabItem[]),
}
