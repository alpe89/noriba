import type { CourseId } from './course.ts'
import type { CardState, ReviewEntry, Settings } from './types.ts'

export interface Backup {
  app: 'noriba'
  version: 1
  exportedAt: number
  /** Assente nei backup fatti quando c'era solo il giapponese. */
  course?: CourseId
  cards: CardState[]
  reviews: ReviewEntry[]
  settings: Settings
}

const isNumber = (x: unknown) => typeof x === 'number' && Number.isFinite(x)

export function isCard(x: any): x is CardState {
  return (
    typeof x?.id === 'string' &&
    ['introducedAt', 'due', 'stability', 'difficulty', 'scheduledDays', 'learningSteps', 'reps', 'lapses', 'lastReview']
      .every((k) => isNumber(x[k])) &&
    ['learning', 'review', 'relearning'].includes(x.phase)
  )
}

export function parseBackup(text: string): Backup {
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Il testo non è un backup valido.')
  }
  if (data?.app !== 'noriba' || data.version !== 1 || !Array.isArray(data.cards) || !data.cards.every(isCard))
    throw new Error('Il testo non è un backup di Noriba.')
  const reviews = Array.isArray(data.reviews)
    ? data.reviews.filter((r: any) => typeof r?.id === 'string' && typeof r.cardId === 'string' && isNumber(r.at))
    : []
  return { ...data, reviews }
}

/** Per ogni carta vince il ripasso più recente: importare non fa mai perdere progressi. */
export function mergeCards(local: Iterable<CardState>, incoming: Iterable<CardState>): CardState[] {
  const merged = new Map<string, CardState>()
  for (const c of [...local, ...incoming]) {
    const prev = merged.get(c.id)
    if (!prev || c.lastReview > prev.lastReview) merged.set(c.id, c)
  }
  return [...merged.values()]
}
