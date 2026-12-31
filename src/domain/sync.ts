import { isCard } from './backup.ts'
import type { CardState, Settings } from './types.ts'

/** Riga dell'archivio remoto: lo stato di una carta, o le opzioni quando l'id è SETTINGS_ROW. */
export interface RemoteRow {
  id: string
  data: unknown
  /** Ora del server in millisecondi. */
  updated: number
}

export const SETTINGS_ROW = '#settings'

/** Cosa manca ancora da mandare. Si salva sul dispositivo, così sopravvive alla chiusura dell'app. */
export interface SyncState {
  /** Ultima modifica remota già letta. 0: questo dispositivo non ha mai sincronizzato. */
  cursor: number
  /** Carte cambiate qui. Il valore è l'ora del ripasso annullato, 0 per un ripasso normale. */
  pending: Record<string, number>
  settings: boolean
}

export const NEVER_SYNCED: SyncState = { cursor: 0, pending: {}, settings: false }

/**
 * Le carte remote da scrivere qui. Quelle cambiate solo altrove si prendono come sono;
 * se la carta è cambiata da tutte e due le parti vince il ripasso più recente.
 */
export function incomingCards(local: ReadonlyMap<string, CardState>, pending: Record<string, number>, rows: RemoteRow[]) {
  const put: CardState[] = []
  const remove: string[] = []
  for (const { id, data } of rows) {
    if (id === SETTINGS_ROW || (data !== null && !(isCard(data) && data.id === id))) continue
    const mine = local.get(id)
    if (id in pending && Math.max(mine?.lastReview ?? 0, pending[id]!) >= (data?.lastReview ?? 0)) continue
    if (data === null) {
      if (mine) remove.push(id)
    } else if (!mine || mine.lastReview !== data.lastReview || mine.due !== data.due) put.push(data)
  }
  return { put, remove }
}

const union = <T>(a: T[] = [], b: T[] = []) => [...new Set([...a, ...b])]

/** Le opzioni da mandare. La voce resta fuori: dipende dal dispositivo. */
export function sharedSettings({ voice: _, ...rest }: Settings): Partial<Settings> {
  return rest
}

export function mergeSettings(local: Settings, remote: Partial<Settings>, state: Pick<SyncState, 'cursor' | 'settings'>): Settings {
  const first = state.cursor === 0
  if (!first && !state.settings) return { ...local, ...remote, voice: local.voice }
  // Quello che si è completato resta completato, ovunque sia successo.
  const done = {
    readTexts: union(local.readTexts, remote.readTexts),
    transcribed: union(local.transcribed, remote.transcribed),
    doneDialogues: union(local.doneDialogues, remote.doneDialogues),
  }
  if (!first) return { ...remote, ...local, ...done }
  return {
    ...local, ...remote, voice: local.voice, ...done,
    written: union(local.written, remote.written),
    knownDecks: union(local.knownDecks, remote.knownDecks),
  }
}
