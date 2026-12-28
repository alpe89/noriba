import { describe, expect, it } from 'vitest'
import { decks, lessons, phrases } from '../src/content/ja/index.ts'
import { buildNetwork, memoryOf, neighbours, stationCode } from '../src/domain/route.ts'
import type { Cards } from '../src/domain/session.ts'
import { DEFAULT_SETTINGS, type CardState, type DeckId, type StudyItem } from '../src/domain/types.ts'

const card = (id: string, stability = 5): CardState => ({
  id, stability, introducedAt: 0, due: 0, difficulty: 5, scheduledDays: 1, learningSteps: 0, reps: 1, lapses: 0, phase: 'review', lastReview: 0,
})
const seen = (items: StudyItem[]): Cards => new Map(items.map((i) => [i.id, card(i.id)]))
const items = (id: DeckId) => decks.find((d) => d.id === id)!.items
const network = (cards: Cards, knownDecks: DeckId[] = []) => buildNetwork(decks, cards, { ...DEFAULT_SETTINGS, knownDecks })

describe('linee e stazioni', () => {
  it('ogni carta sta in una sola stazione della sua linea, nell’ordine di studio', () => {
    for (const d of decks) expect(d.stations.flatMap((s) => s.items)).toEqual(d.items)
  })
  it('le stazioni delle frasi sono le lezioni di grammatica', () => {
    const deck = decks.find((d) => d.id === 'phrases')!
    expect(deck.stations).toHaveLength(lessons.length)
    deck.stations.forEach((s, i) => expect(s.items).toEqual(phrases.filter((p) => p.lesson === lessons[i]!.id)))
  })
  it('da zero si parte dalla prima stazione degli hiragana', () => {
    const n = network(new Map())
    expect(n.current.stations[n.current.at]).toMatchObject({ code: 'H01', name: 'あいうえお', state: 'here' })
    expect(neighbours(n)).toMatchObject({ previous: undefined, next: { code: 'H02' } })
    expect(n.main.map((l) => l.status)).toEqual(['current', 'locked', 'locked', 'locked'])
    expect(n.phrases.status).toBe('available')
  })
  it('a fine linea la prossima fermata è il capolinea successivo', () => {
    const hiragana = items('hiragana')
    const n = network(seen(hiragana.slice(0, -1)))
    expect(n.current.stations[n.current.at]!.code).toBe('H26')
    expect(neighbours(n).next!.code).toBe('K01')
  })
  it('una linea già nota si salta senza inventare carte viste', () => {
    const n = network(new Map(), ['hiragana'])
    expect(n.main[0]).toMatchObject({ status: 'known', progress: { seen: 0 } })
    expect(n.current.deck.id).toBe('katakana')
  })
  it('viste tutte le carte si è al capolinea', () => {
    const n = network(seen(decks.flatMap((d) => d.items)))
    expect(n.finished).toBe(true)
    expect(neighbours(n).next).toBeUndefined()
  })
  it('codici e stato di memoria', () => {
    expect(stationCode('H', 1)).toBe('H02')
    const cards: Cards = new Map([['a', card('a', 5)], ['b', card('b', 21)]])
    expect(['x', 'a', 'b'].map((id) => memoryOf(id, cards))).toEqual(['new', 'learning', 'solid'])
  })
})
