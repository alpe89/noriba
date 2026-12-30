import { mergeCards, parseBackup, type Backup } from '../domain/backup.ts'
import { DEFAULT_SETTINGS, type CardState, type Grade, type ReviewEntry, type Settings } from '../domain/types.ts'
import type { CourseId } from '../domain/course.ts'
import type { ReviewStore, Scheduler } from '../ports/index.ts'

export interface Snapshot {
  cards: ReadonlyMap<string, CardState>
  settings: Settings
}

interface Undoable {
  entry: ReviewEntry
  previous: CardState | undefined
}

/** Casi d'uso dell'app. Tiene lo stato in memoria e scrive ogni cambiamento sullo store. */
export class StudyService {
  private snapshot: Snapshot = { cards: new Map(), settings: DEFAULT_SETTINGS }
  private listeners = new Set<() => void>()
  private last: Undoable | undefined
  private readonly store: ReviewStore
  private readonly scheduler: Scheduler
  private readonly clock: () => number

  private readonly course: CourseId

  constructor(store: ReviewStore, scheduler: Scheduler, clock: () => number = Date.now, course: CourseId = 'ja') {
    this.course = course
    this.store = store
    this.scheduler = scheduler
    this.clock = clock
  }

  getSnapshot = () => this.snapshot

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private set(next: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...next }
    this.listeners.forEach((l) => l())
  }

  async init() {
    const { cards, settings } = await this.store.load()
    this.set({ cards: new Map(cards.map((c) => [c.id, c])), settings: { ...DEFAULT_SETTINGS, ...settings } })
  }

  preview(id: string, grade: Grade): CardState {
    return this.scheduler.review(id, this.snapshot.cards.get(id), grade, this.clock())
  }

  async answer(id: string, grade: Grade): Promise<CardState> {
    const at = this.clock()
    const previous = this.snapshot.cards.get(id)
    const card = this.scheduler.review(id, previous, grade, at)
    const entry: ReviewEntry = { id: `${id}@${at}`, cardId: id, grade, at }
    await this.store.saveReview(card, entry)
    this.last = { entry, previous }
    this.set({ cards: new Map(this.snapshot.cards).set(id, card) })
    return card
  }

  async undo(): Promise<string | undefined> {
    const last = this.last
    if (!last) return undefined
    await this.store.undoReview(last.previous, last.entry)
    this.last = undefined
    const cards = new Map(this.snapshot.cards)
    if (last.previous) cards.set(last.previous.id, last.previous)
    else cards.delete(last.entry.cardId)
    this.set({ cards })
    return last.entry.cardId
  }

  async updateSettings(patch: Partial<Settings>) {
    const settings = { ...this.snapshot.settings, ...patch }
    await this.store.saveSettings(settings)
    this.set({ settings })
  }

  async exportBackup(): Promise<string> {
    const backup: Backup = {
      app: 'noriba',
      version: 1,
      exportedAt: this.clock(),
      course: this.course,
      cards: [...this.snapshot.cards.values()],
      reviews: await this.store.allReviews(),
      settings: this.snapshot.settings,
    }
    return JSON.stringify(backup)
  }

  async importBackup(text: string): Promise<number> {
    const backup = parseBackup(text)
    if ((backup.course ?? 'ja') !== this.course) throw new Error('Questo backup è di un’altra lingua: cambia corso qui sopra e riprova.')
    const cards = mergeCards(this.snapshot.cards.values(), backup.cards)
    await this.store.importAll(cards, backup.reviews)
    this.last = undefined
    const { settings } = this.snapshot
    const union = (a: string[], b: string[] | undefined) => [...new Set([...a, ...(b ?? [])])]
    await this.updateSettings({
      readTexts: union(settings.readTexts, backup.settings?.readTexts),
      transcribed: union(settings.transcribed, backup.settings?.transcribed),
      doneDialogues: union(settings.doneDialogues, backup.settings?.doneDialogues),
      written: union(settings.written, backup.settings?.written),
    })
    this.set({ cards: new Map(cards.map((c) => [c.id, c])) })
    return backup.cards.length
  }
}
