import type { CardState, Deck, DeckId, Settings, StudyItem } from './types.ts'

/** Oltre questi giorni di stabilità stimata una carta è consolidata. */
export const SOLID_DAYS = 21

export type Cards = ReadonlyMap<string, CardState>

export const DAY = 86_400_000
/** Una carta appena sbagliata si può anticipare di tanto, se non resta altro da fare. */
export const LEARN_AHEAD = 20 * 60_000

export function startOfDay(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function startOfTomorrow(now: number): number {
  const d = new Date(now)
  d.setHours(24, 0, 0, 0)
  return d.getTime()
}

export function isDeckCovered(deck: Deck, cards: Cards, settings: Settings): boolean {
  return settings.knownDecks.includes(deck.id) || deck.items.every((i) => cards.has(i.id))
}

/**
 * Le prossime carte nuove. I mazzi sbloccati si alternano secondo il loro peso, così
 * frasi, kana, vocaboli e kanji avanzano insieme invece che uno dopo l'altro.
 */
export function pickNew(decks: Deck[], cards: Cards, settings: Settings, limit: number): StudyItem[] {
  const covered = new Set<DeckId>(decks.filter((d) => isDeckCovered(d, cards, settings)).map((d) => d.id))
  const queues = decks
    .filter((d) => !settings.knownDecks.includes(d.id))
    .map((d) => ({
      weight: d.weight,
      items: d.items.filter((i) => !cards.has(i.id) && i.requires.every((r) => covered.has(r))),
    }))
  const picked: StudyItem[] = []
  while (picked.length < limit && queues.some((q) => q.items.length)) {
    for (const q of queues) picked.push(...q.items.splice(0, q.weight))
  }
  return picked.slice(0, limit)
}

export function introducedToday(cards: Cards, now: number): number {
  const from = startOfDay(now)
  let n = 0
  for (const c of cards.values()) if (c.introducedAt >= from) n++
  return n
}

export interface Plan {
  due: StudyItem[]
  fresh: StudyItem[]
}

/** Lavoro di oggi: ripassi in scadenza entro stasera e carte nuove rimaste nella quota. */
export function planToday(decks: Deck[], cards: Cards, settings: Settings, now: number, extra = 0): Plan {
  const until = startOfTomorrow(now)
  const due = decks
    .flatMap((d) => d.items)
    .filter((i) => {
      const c = cards.get(i.id)
      if (!c) return false
      return c.phase === 'review' ? c.due < until : c.due <= now + LEARN_AHEAD
    })
    .sort((a, b) => cards.get(a.id)!.due - cards.get(b.id)!.due)
  const quota = Math.max(0, settings.newPerDay + extra - introducedToday(cards, now))
  return { due, fresh: pickNew(decks, cards, settings, quota) }
}

/** Distribuisce le carte nuove in mezzo ai ripassi. */
export function buildQueue({ due, fresh }: Plan): StudyItem[] {
  if (!fresh.length) return due
  const every = Math.max(1, Math.floor(due.length / fresh.length))
  const queue: StudyItem[] = []
  const rest = [...fresh]
  due.forEach((item, i) => {
    queue.push(item)
    if ((i + 1) % every === 0 && rest.length) queue.push(rest.shift()!)
  })
  return [...queue, ...rest]
}

/** Rimette una carta nella coda dopo `gap` altre. */
export function reinsert(queue: StudyItem[], item: StudyItem, gap: number): StudyItem[] {
  const next = [...queue]
  next.splice(Math.min(gap, next.length), 0, item)
  return next
}

export interface DeckProgress {
  total: number
  seen: number
  /** Carte che FSRS stima di ricordare per almeno tre settimane. */
  solid: number
}

export function deckProgress(deck: Deck, cards: Cards): DeckProgress {
  let seen = 0
  let solid = 0
  for (const i of deck.items) {
    const c = cards.get(i.id)
    if (!c) continue
    seen++
    if (c.stability >= SOLID_DAYS) solid++
  }
  return { total: deck.items.length, seen, solid }
}
