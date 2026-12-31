import { describe, expect, it } from 'vitest'
import { course, decks, dialogues, lessons, phrases, readings, vocab } from '../src/content/en/index.ts'
import { correctWords, heardMatches, isClozeCorrect, isPhraseCorrect, isSentenceCorrect, listeningOptions, phraseTiles, plainText } from '../src/domain/answer.ts'
import { foldEnglish, sameEnglish } from '../src/domain/english.ts'
import { buildNetwork } from '../src/domain/route.ts'
import { DEFAULT_SETTINGS } from '../src/domain/types.ts'

const phrase = (start: string) => phrases.find((p) => plainText(p.tokens).startsWith(start))!

describe('confronto delle frasi inglesi', () => {
  it.each([
    ["I'm working now, I'll call you later.", 'i am working now i will call you later'],
    ["She's gone to the bank.", 'She has gone to the bank'],
    ["It's going to rain", 'it is going to rain'],
    ["You don't have to come.", 'you do not have to come'],
    ["I’d like a table", 'I would like a table'],
    ["I won't tell anyone", 'i will not tell anyone'],
    ["We've already seen it", 'we have already seen it'],
  ])('%s vale quanto la forma estesa', (a, b) => expect(sameEnglish(a, b)).toBe(true))
  it.each([
    ["She's gone to the bank", 'She is gone to the bank'],
    ['I went home', 'I go home'],
    ["You mustn't come", 'You must come'],
    ['a cat', ''],
  ])('%s non è %s', (a, b) => expect(sameEnglish(a, b)).toBe(false))
  it('il possessivo resta diverso dal verbo', () => expect(foldEnglish("my brother's son")).toBe('my brothers son'))
  it('dice fino a dove la frase è giusta', () => {
    const { tokens } = phrase('I went to the supermarket')
    expect(correctWords(tokens, 'I went to the market')).toBe(4)
    expect(correctWords(tokens, 'I goes')).toBe(1)
    expect(isSentenceCorrect(tokens, 'i went to the supermarket yesterday')).toBe(true)
    expect(heardMatches(tokens, 'I went to the supermarket yesterday')).toBe(true)
  })
})

describe('corso di inglese', () => {
  it('ogni frase d’esempio contiene la sua risposta una volta sola e la accetta', () => {
    for (const v of vocab) {
      expect(isClozeCorrect(v, v.example!.answer), v.word).toBe(true)
      expect(v.example!.before + v.example!.after, v.word).not.toMatch(/[[\]]/)
      expect(v.reading, v.word).toMatch(/^\/.+\/$/)
    }
  })
  it('ogni frase si compone con le sue tessere, senza doppioni ambigui', () => {
    for (const p of phrases) {
      const tiles = phraseTiles(p, phrases)
      expect(isPhraseCorrect(p, p.tokens)).toBe(true)
      expect(tiles.length).toBeGreaterThanOrEqual(p.tokens.length)
      expect(p.tokens.every((t) => t.kana.length > 0 && !/[.,?!]$/.test(t.kana)), p.id).toBe(true)
    }
  })
  it('lezioni, dialoghi e testi sono completi', () => {
    for (const l of lessons) {
      expect(l.grammar.length, l.id).toBeGreaterThan(0)
      expect(phrases.filter((p) => p.lesson === l.id).length, l.id).toBeGreaterThanOrEqual(6)
    }
    for (const d of dialogues) expect(new Set(d.lines.map((x) => x.mine)).size, d.id).toBe(2)
    for (const r of readings) {
      expect(r.questions.length, r.id).toBe(2)
      expect(r.questions.every((q) => q.options.length === 3)).toBe(true)
      expect(r.sentences.every((s) => !/[{}=]/.test(plainText(s.tokens))), r.id).toBe(true)
    }
  })
  it('tutte le carte hanno il prefisso della lingua e id unici', () => {
    const ids = decks.flatMap((d) => d.items.map((i) => i.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => id.startsWith('en:'))).toBe(true)
  })
  it('la mappa parte dal primo livello', () => {
    const network = buildNetwork(decks, new Map(), DEFAULT_SETTINGS)
    expect(network.current.deck.id).toBe('a2')
    expect(network.current.stations[0]!.code).toBe('A2-01')
    expect(network.main.map((l) => l.status)).toEqual(['current', 'locked', 'locked', 'locked', 'locked'])
  })
  it('l’ascolto propone quattro significati diversi', () => {
    for (const v of course.vocab) expect(new Set(listeningOptions(v, course.vocab).map((o) => o.it)).size).toBe(4)
  })
})
