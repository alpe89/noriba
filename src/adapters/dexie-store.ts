import { Dexie, type EntityTable } from 'dexie'
import type { SyncState } from '../domain/sync.ts'
import type { CardState, ReviewEntry, Settings } from '../domain/types.ts'
import type { ReviewStore } from '../ports/index.ts'

type Db = Dexie & {
  cards: EntityTable<CardState, 'id'>
  reviews: EntityTable<ReviewEntry, 'id'>
  settings: EntityTable<Settings & { id: string }, 'id'>
  sync: EntityTable<SyncState & { id: string }, 'id'>
}

export async function createDexieStore(name = 'noriba'): Promise<ReviewStore> {
  const db = new Dexie(name) as Db
  db.version(1).stores({ cards: 'id, due', reviews: 'id, cardId, at', settings: 'id' })
  db.version(2).stores({ sync: 'id' })
  await db.open()
  return {
    async load() {
      const [cards, saved] = await Promise.all([db.cards.toArray(), db.settings.get('settings')])
      if (!saved) return { cards, settings: undefined }
      const { id: _, ...settings } = saved
      return { cards, settings }
    },
    async saveReview(card, entry) {
      await db.transaction('rw', db.cards, db.reviews, async () => {
        await db.cards.put(card)
        await db.reviews.put(entry)
      })
    },
    async undoReview(previous, entry) {
      await db.transaction('rw', db.cards, db.reviews, async () => {
        if (previous) await db.cards.put(previous)
        else await db.cards.delete(entry.cardId)
        await db.reviews.delete(entry.id)
      })
    },
    async saveSettings(settings) {
      await db.settings.put({ ...settings, id: 'settings' })
    },
    allReviews: () => db.reviews.toArray(),
    async importAll(cards, reviews) {
      await db.transaction('rw', db.cards, db.reviews, async () => {
        await db.cards.bulkPut(cards)
        await db.reviews.bulkPut(reviews)
      })
    },
    removeCards: (ids) => db.cards.bulkDelete(ids),
    async loadSync() {
      const saved = await db.sync.get('sync')
      return saved && { cursor: saved.cursor, pending: saved.pending, settings: saved.settings }
    },
    async saveSync(state) {
      await db.sync.put({ ...state, id: 'sync' })
    },
  }
}
