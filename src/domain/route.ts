import { deckProgress, isDeckCovered, SOLID_DAYS, type Cards, type DeckProgress } from './session.ts'
import type { Deck, Settings, StationInfo } from './types.ts'

/**
 * known: saltata perché già conosciuta. completed: tutte le carte viste.
 * current: la linea che si sta percorrendo. available: aperta in parallelo. locked: serve prima un'altra linea.
 */
export type LineStatus = 'known' | 'completed' | 'current' | 'available' | 'locked'

export interface Station extends StationInfo {
  code: string
  seen: number
  state: 'done' | 'here' | 'ahead'
}

export interface Line {
  deck: Deck
  status: LineStatus
  progress: DeckProgress
  stations: Station[]
  /** Indice della stazione corrente: la prima con carte mai viste, o l'ultima a linea finita. */
  at: number
}

export const stationCode = (line: string, index: number) =>
  `${line}${line.length > 1 ? '-' : ''}${String(index + 1).padStart(2, '0')}`

export function buildLine(deck: Deck, decks: Deck[], cards: Cards, settings: Settings, isCurrent: boolean): Line {
  const known = settings.knownDecks.includes(deck.id)
  const progress = deckProgress(deck, cards)
  const complete = progress.seen === progress.total
  const seen = deck.stations.map((s) => s.items.filter((i) => cards.has(i.id)).length)
  const firstOpen = known ? -1 : deck.stations.findIndex((s, i) => seen[i]! < s.items.length)
  const covered = new Set(decks.filter((d) => isDeckCovered(d, cards, settings)).map((d) => d.id))
  const open = deck.items.some((i) => i.requires.every((r) => covered.has(r)))
  const status: LineStatus = known ? 'known' : complete ? 'completed' : isCurrent ? 'current' : open ? 'available' : 'locked'
  return {
    deck,
    status,
    progress,
    at: firstOpen === -1 ? deck.stations.length - 1 : firstOpen,
    stations: deck.stations.map((s, i) => ({
      ...s,
      code: stationCode(deck.code, i),
      seen: seen[i]!,
      state: known || seen[i] === s.items.length ? 'done' : i === firstOpen && open ? 'here' : 'ahead',
    })),
  }
}

export interface Network {
  /** Linee da percorrere in ordine: kana, vocaboli, kanji. */
  main: Line[]
  /** Le frasi corrono in parallelo dal primo giorno. */
  phrases: Line
  current: Line
  finished: boolean
}

export function buildNetwork(decks: Deck[], cards: Cards, settings: Settings): Network {
  const mainDecks = decks.filter((d) => d.id !== 'phrases')
  const here = mainDecks.find((d) => !isDeckCovered(d, cards, settings))
  const line = (d: Deck) => buildLine(d, decks, cards, settings, d === here)
  const main = mainDecks.map(line)
  return {
    main,
    phrases: line(decks.find((d) => d.id === 'phrases')!),
    current: main.find((l) => l.deck === here) ?? main.at(-1)!,
    finished: here === undefined,
  }
}

export interface Stop {
  code: string
  name: string
  label: string
}

/** Le fermate prima e dopo quella corrente, cambiando linea ai capolinea. */
export function neighbours(network: Network): { previous: Stop | undefined; next: Stop | undefined } {
  const { main, current, finished } = network
  const index = main.indexOf(current)
  return {
    previous: current.stations[current.at - 1] ?? main[index - 1]?.stations.at(-1),
    next: finished ? undefined : (current.stations[current.at + 1] ?? main[index + 1]?.stations[0]),
  }
}

/** Stato di memoria di una carta: mai vista, in studio, consolidata. */
export type Memory = 'new' | 'learning' | 'solid'
export function memoryOf(id: string, cards: Cards): Memory {
  const card = cards.get(id)
  return !card ? 'new' : card.stability >= SOLID_DAYS ? 'solid' : 'learning'
}
