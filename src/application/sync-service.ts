import type { CourseId } from '../domain/course.ts'
import { incomingCards, mergeSettings, NEVER_SYNCED, SETTINGS_ROW, sharedSettings, type SyncState } from '../domain/sync.ts'
import type { Settings } from '../domain/types.ts'
import { SignedOutError, type RemoteStore, type ReviewStore } from '../ports/index.ts'
import type { LocalChange, StudyService } from './study-service.ts'

export interface SyncStatus {
  phase: 'waiting' | 'syncing' | 'done' | 'failed' | 'signed-out'
  /** Ora dell'ultima sincronizzazione riuscita da quando l'app è aperta. */
  at: number | undefined
}

/** Margine sulle modifiche salvate dal server mentre si leggeva. Rileggere una riga non cambia niente. */
const OVERLAP = 60_000

/**
 * Tiene allineati il dispositivo e l'archivio remoto. L'app funziona sempre sui dati locali.
 * Senza archivio remoto (nessuno collegato) segna soltanto cosa mandare al prossimo accesso.
 */
export class SyncService {
  private state: SyncState = NEVER_SYNCED
  private status: SyncStatus = { phase: 'waiting', at: undefined }
  private listeners = new Set<() => void>()
  private running: Promise<void> | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Cresce a ogni modifica delle opzioni, per accorgersi di quelle fatte durante l'invio. */
  private settingsEdits = 0
  private readonly study: StudyService
  private readonly store: ReviewStore
  private readonly remote: RemoteStore | undefined
  private readonly course: CourseId
  private readonly delay: number

  constructor(study: StudyService, store: ReviewStore, remote: RemoteStore | undefined, course: CourseId, delay = 4000) {
    this.study = study
    this.store = store
    this.remote = remote
    this.course = course
    this.delay = delay
  }

  getStatus = () => this.status

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private setStatus(status: Partial<SyncStatus>) {
    this.status = { ...this.status, ...status }
    this.listeners.forEach((l) => l())
  }

  /** Da chiamare dopo `study.init()`. */
  async start() {
    const saved = await this.store.loadSync()
    if (saved) this.state = saved
    else {
      // Primo accesso: tutto quello che c'è già qui entra nell'account.
      const { cards } = this.study.getSnapshot()
      this.state = { ...NEVER_SYNCED, pending: Object.fromEntries([...cards.keys()].map((id) => [id, 0])) }
    }
    this.study.onLocalChange = (change) => this.note(change)
  }

  private note(change: LocalChange) {
    if (change.kind === 'settings') {
      this.settingsEdits++
      this.state = { ...this.state, settings: true }
    } else {
      const added = Object.fromEntries(change.ids.map((id) => [id, change.undoneAt ?? 0]))
      this.state = { ...this.state, pending: { ...this.state.pending, ...added } }
    }
    this.save()
    if (!this.remote) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.sync(), this.delay)
  }

  private save = () => this.store.saveSync(this.state).catch(() => {})

  /** Riceve e manda le novità. Se è già in corso, aspetta quella. Non solleva errori: l'esito è nello stato. */
  sync(): Promise<void> {
    if (!this.remote) return Promise.resolve()
    clearTimeout(this.timer)
    this.running ??= this.run(this.remote).finally(() => {
      this.running = undefined
    })
    return this.running
  }

  private async run(remote: RemoteStore) {
    this.setStatus({ phase: 'syncing' })
    try {
      await this.pull(remote)
      await this.push(remote)
      this.setStatus({ phase: 'done', at: Date.now() })
    } catch (e) {
      this.setStatus({ phase: e instanceof SignedOutError ? 'signed-out' : 'failed' })
    }
  }

  private async pull(store: RemoteStore) {
    const rows = await store.pull(this.course, Math.max(0, this.state.cursor - OVERLAP))
    const { cards, settings } = this.study.getSnapshot()
    const { put, remove } = incomingCards(cards, this.state.pending, rows)
    const remote = rows.find((r) => r.id === SETTINGS_ROW)
    let merged: Settings | undefined
    if (remote?.data && typeof remote.data === 'object') {
      const next = mergeSettings(settings, remote.data as Partial<Settings>, this.state)
      if (JSON.stringify(next) !== JSON.stringify(settings)) merged = next
    }
    if (put.length || remove.length || merged) await this.study.applyRemote(put, remove, merged)
    const pending = { ...this.state.pending }
    for (const id of [...put.map((c) => c.id), ...remove]) delete pending[id]
    this.state = {
      cursor: Math.max(this.state.cursor, ...rows.map((r) => r.updated)),
      pending,
      // Al primo accesso le opzioni unite vanno rimandate su.
      settings: this.state.settings || this.state.cursor === 0,
    }
    await this.save()
  }

  private async push(remote: RemoteStore) {
    const { cards, settings } = this.study.getSnapshot()
    const sent = Object.keys(this.state.pending).map((id) => ({ id, data: cards.get(id) ?? null }))
    const withSettings = this.state.settings
    const edits = this.settingsEdits
    const rows: { id: string; data: unknown }[] = [...sent]
    if (withSettings) rows.push({ id: SETTINGS_ROW, data: sharedSettings(settings) })
    if (!rows.length) return
    await remote.push(this.course, rows)
    // Una carta ripassata di nuovo durante l'invio resta da mandare.
    const now = this.study.getSnapshot().cards
    const pending = { ...this.state.pending }
    for (const { id, data } of sent) if ((now.get(id) ?? null) === data) delete pending[id]
    this.state = {
      // Un primo invio riuscito conta come sincronizzato anche se l'archivio remoto era vuoto.
      cursor: this.state.cursor || 1,
      pending,
      settings: withSettings && edits === this.settingsEdits ? false : this.state.settings,
    }
    await this.save()
  }
}
