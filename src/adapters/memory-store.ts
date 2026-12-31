import type { SyncState } from '../domain/sync.ts'
import type { CardState, ReviewEntry, Settings } from '../domain/types.ts'
import type { ReviewStore } from '../ports/index.ts'

/** Per i test e per i browser che negano IndexedDB: i progressi durano quanto la pagina. */
export function createMemoryStore(): ReviewStore {
  const cards = new Map<string, CardState>()
  const reviews = new Map<string, ReviewEntry>()
  let settings: Settings | undefined
  let sync: SyncState | undefined
  return {
    load: async () => ({ cards: [...cards.values()], settings }),
    async saveReview(card, entry) {
      cards.set(card.id, card)
      reviews.set(entry.id, entry)
    },
    async undoReview(previous, entry) {
      if (previous) cards.set(previous.id, previous)
      else cards.delete(entry.cardId)
      reviews.delete(entry.id)
    },
    async saveSettings(next) {
      settings = next
    },
    allReviews: async () => [...reviews.values()],
    async importAll(newCards, newReviews) {
      newCards.forEach((c) => cards.set(c.id, c))
      newReviews.forEach((r) => reviews.set(r.id, r))
    },
    async removeCards(ids) {
      ids.forEach((id) => cards.delete(id))
    },
    loadSync: async () => sync,
    async saveSync(next) {
      sync = structuredClone(next)
    },
  }
}
