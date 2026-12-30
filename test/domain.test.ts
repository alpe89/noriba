import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createDexieStore } from '../src/adapters/dexie-store.ts'
import { createFsrsScheduler } from '../src/adapters/fsrs-scheduler.ts'
import { createMemoryStore } from '../src/adapters/memory-store.ts'
import { pickJapaneseVoice } from '../src/adapters/web-speaker.ts'
import { StudyService } from '../src/application/study-service.ts'
import { kanjiInfo, loadStrokes } from '../src/content/ja/script.ts'
import { allVocab, decks, dialogues, lessons, phrases as allPhrases, readings } from '../src/content/ja/index.ts'
import { toRomaji } from '../src/content/ja/romaji.ts'
import { heardMatches, isPhraseCorrect, correctWords, isSentenceRomajiCorrect, isRomajiCorrect, listeningOptions, phraseTiles } from '../src/domain/answer.ts'
import { buildQueue, DAY, planToday, startOfTomorrow } from '../src/domain/session.ts'
import { DEFAULT_SETTINGS, type CardState, type KanaItem } from '../src/domain/types.ts'

const NOW = new Date(2027, 0, 10, 9, 0).getTime()
const [phrases, hiragana, katakana, vocab, kanji] = decks as [any, any, any, any, any]
const card = (id: string, patch: Partial<CardState> = {}): CardState => ({
  id, introducedAt: NOW - 9 * DAY, due: NOW + 9 * DAY, stability: 10, difficulty: 5, scheduledDays: 9,
  learningSteps: 0, reps: 3, lapses: 0, phase: 'review', lastReview: NOW - DAY, ...patch,
})
const seen = (...ds: any[]) => new Map(ds.flatMap((d) => d.items).map((i: any) => [i.id, card(i.id)]))

describe('contenuti', () => {
  it('ha id unici e le dimensioni attese', () => {
    const ids = decks.flatMap((d) => d.items.map((i) => i.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(decks.map((d) => d.items.length)).toEqual([162, 104, 104, 716, 79])
  })
  it('ha i tratti per ogni kana singolo e ogni kanji', async () => {
    const strokes = await loadStrokes()
    const chars = [...hiragana.items, ...katakana.items, ...kanji.items].map((i) => i.char).filter((c) => c.length === 1)
    expect(chars.filter((c) => !strokes[c]?.length)).toEqual([])
  })
  it('converte bene il katakana', () => {
    expect(katakana.items.slice(0, 5).map((i: KanaItem) => i.char).join('')).toBe('アイウエオ')
  })
})

describe('frasi', () => {
  it('ogni lezione ha grammatica e frasi, ogni dialogo dà la parola a entrambi', () => {
    for (const l of lessons) {
      expect(l.grammar.length).toBeGreaterThan(0)
      expect(allPhrases.filter((p) => p.lesson === l.id).length).toBeGreaterThanOrEqual(6)
    }
    for (const d of dialogues) expect(new Set(d.lines.map((l) => l.mine)).size).toBe(2)
  })
  it('le tessere bastano sempre a comporre la frase', () => {
    for (const p of allPhrases) {
      const left = phraseTiles(p, allPhrases).map((t) => t.text)
      for (const t of p.tokens) expect(left.splice(left.indexOf(t.text), 1)).toEqual([t.text])
      expect(isPhraseCorrect(p, p.tokens)).toBe(true)
      expect(isPhraseCorrect(p, p.tokens.slice(1))).toBe(false)
    }
  })
  it('converte in romaji doppie, vocali lunghe, sillabe straniere e particelle', () => {
    const cases = { いっしょに: 'isshoni', まっちゃ: 'matcha', コーヒー: 'koohii', パーティー: 'paatii', きんえん: "kin'en", こんにちは: 'konnichiha' }
    for (const [kana, romaji] of Object.entries(cases)) expect(toRomaji(kana)).toBe(romaji)
    expect(['は', 'へ', 'を'].map((p) => toRomaji(p, true))).toEqual(['wa', 'e', 'o'])
  })
  it('riconosce la frase detta sia in kanji sia in kana', () => {
    const p = allPhrases.find((x) => x.it === 'Vado alla stazione.')!
    expect(heardMatches(p.tokens, '駅に行きます。')).toBe(true)
    expect(heardMatches(p.tokens, 'エキにいきます')).toBe(true)
    expect(heardMatches(p.tokens, '駅で行きます')).toBe(false)
  })
})

describe('piano di oggi', () => {
  it('parte da frasi e hiragana, una frase ogni due kana', () => {
    const { due, fresh } = planToday(decks, new Map(), DEFAULT_SETTINGS, NOW)
    expect(due).toEqual([])
    expect(fresh).toHaveLength(15)
    expect(fresh.filter((i) => i.deck === 'phrases')).toHaveLength(5)
    expect(fresh.filter((i) => i.deck === 'hiragana')).toHaveLength(10)
  })
  it('chi conosce già gli hiragana passa a katakana e vocaboli senza katakana', () => {
    const { fresh } = planToday(decks, new Map(), { ...DEFAULT_SETTINGS, knownDecks: ['hiragana'] }, NOW)
    expect(new Set(fresh.map((i) => i.deck))).toEqual(new Set(['phrases', 'katakana', 'vocab']))
    expect(fresh.some((i) => i.kind === 'vocab' && /[ァ-ヶ]/.test(i.reading))).toBe(false)
  })
  it('sblocca i kanji dopo entrambi i kana', () => {
    const { fresh } = planToday(decks, seen(hiragana, katakana), DEFAULT_SETTINGS, NOW)
    expect(new Set(fresh.map((i) => i.deck))).toEqual(new Set(['phrases', 'vocab', 'kanji']))
  })
  it('scala le carte già introdotte oggi e riparte domani', () => {
    const cards = new Map(hiragana.items.slice(0, 15).map((i: any) => [i.id, card(i.id, { introducedAt: NOW })])) as any
    expect(planToday(decks, cards, DEFAULT_SETTINGS, NOW).fresh).toHaveLength(0)
    expect(planToday(decks, cards, DEFAULT_SETTINGS, NOW, 10).fresh).toHaveLength(10)
    expect(planToday(decks, cards, DEFAULT_SETTINGS, startOfTomorrow(NOW)).fresh).toHaveLength(15)
  })
  it('include i ripassi di stasera ma non quelli di domani', () => {
    const [a, b] = hiragana.items
    const cards = new Map([[a.id, card(a.id, { due: NOW + 3_600_000 })], [b.id, card(b.id, { due: startOfTomorrow(NOW) })]])
    expect(planToday(decks, cards, DEFAULT_SETTINGS, NOW).due.map((i) => i.id)).toEqual([a.id])
  })
  it('la coda contiene ogni carta una volta sola', () => {
    const plan = { due: hiragana.items.slice(0, 7), fresh: katakana.items.slice(0, 3) }
    expect(new Set(buildQueue(plan)).size).toBe(10)
  })
})

describe('letture', () => {
  const tokens = readings.flatMap((r) => [...r.heading, ...r.sentences.flatMap((s) => s.tokens)])
  const chars = (text: string) => tokens.find((t) => t.text === text)!.chars.map((c) => [c.char, c.kana, c.romaji])
  it('i caratteri ricompongono sempre la parola e la sua lettura', () => {
    for (const t of tokens) {
      expect(t.chars.map((c) => c.char).join('')).toBe(t.text.replace(/[。、]$/, ''))
      if (t.chars.every((c) => c.kana)) expect(t.chars.map((c) => c.kana).join('')).toBe(t.kana)
    }
  })
  it('dà la lettura di ogni kanji dentro la parola, anche con i cambi di suono', () => {
    expect(chars('電車')).toEqual([['電', 'でん', 'den'], ['車', 'しゃ', 'sha']])
    expect(chars('一匹')).toEqual([['一', 'いっ', 'ip'], ['匹', 'ぴき', 'piki']])
    expect(chars('明日')).toEqual([['明', undefined, undefined], ['日', undefined, undefined]])
  })
  it('conosce il significato di ogni kanji dei testi', () => {
    const kanji = tokens.flatMap((t) => [...t.text]).filter((c) => /\p{Script=Han}/u.test(c))
    expect(kanji.filter((c) => !kanjiInfo(c)?.it)).toEqual([])
  })
})

describe('voce', () => {
  const pick = (...names: string[]) => pickJapaneseVoice(names.map((name) => ({ name, lang: 'ja-JP' })))?.name
  it('preferisce una voce naturale a quelle caricaturali di macOS', () => {
    expect(pick('Eddy (Japanese (Japan))', 'Kyoko', 'Rocko (Japanese (Japan))')).toBe('Kyoko')
    expect(pick('Kyoko', 'Kyoko (Enhanced)')).toBe('Kyoko (Enhanced)')
    expect(pick('Eddy (Japanese (Japan))')).toBe('Eddy (Japanese (Japan))')
    expect(pickJapaneseVoice([{ name: 'Alice', lang: 'it-IT' }])).toBeUndefined()
  })
})

describe('risposte', () => {
  const find = (c: string) => hiragana.items.find((i: KanaItem) => i.char === c) as KanaItem
  it('accetta le romanizzazioni alternative', () => {
    expect(isRomajiCorrect(find('し'), ' SHI ')).toBe(true)
    expect(isRomajiCorrect(find('し'), 'si')).toBe(true)
    expect(isRomajiCorrect(find('し'), 'chi')).toBe(false)
  })
  it('propone sempre quattro opzioni distinte con quella giusta', () => {
    for (const target of allVocab) {
      const options = listeningOptions(target, allVocab)
      expect(options).toContain(target)
      expect(new Set(options.map((o) => o.it)).size).toBe(4)
      expect(new Set(options.map((o) => o.reading)).size).toBe(4)
    }
  })
})

describe.each([
  ['memoria', async () => createMemoryStore()],
  ['IndexedDB', () => createDexieStore(`t${Math.random()}`)],
])('servizio con store %s', (_, makeStore) => {
  it('salva, annulla e ricarica', async () => {
    let now = NOW
    const store = await makeStore()
    const service = new StudyService(store, createFsrsScheduler(), () => now)
    await service.init()
    const id = hiragana.items[0].id
    const one = await service.answer(id, 'good')
    expect(one.phase).toBe('learning')
    now = one.due
    const two = await service.answer(id, 'good')
    expect(two.phase).toBe('review')
    expect(two.due - now).toBeGreaterThanOrEqual(DAY)
    expect(await service.undo()).toBe(id)
    expect(service.getSnapshot().cards.get(id)).toEqual(one)
    expect(await service.undo()).toBeUndefined()

    await service.updateSettings({ newPerDay: 5 })
    const again = new StudyService(store, createFsrsScheduler(), () => now)
    await again.init()
    expect(again.getSnapshot().cards.get(id)).toEqual(one)
    expect(again.getSnapshot().settings.newPerDay).toBe(5)
    expect(await store.allReviews()).toHaveLength(1)
  })
  it('importare un backup vecchio non sovrascrive progressi più recenti', async () => {
    let now = NOW
    const service = new StudyService(await makeStore(), createFsrsScheduler(), () => now)
    const [a, b] = hiragana.items
    await service.answer(a.id, 'good')
    await service.answer(b.id, 'good')
    const backup = await service.exportBackup()
    now += DAY
    const newer = await service.answer(a.id, 'easy')
    expect(await service.importBackup(backup)).toBe(2)
    expect(service.getSnapshot().cards.get(a.id)).toEqual(newer)
    await expect(service.importBackup('{"app":"altro"}')).rejects.toThrow('Noriba')
    await expect(service.importBackup('ciao')).rejects.toThrow('valido')
  })
})

describe('frasi scritte in romaji', () => {
  const mine = [...allPhrases, ...dialogues.flatMap((d) => d.lines)].map((l) => l.tokens)
  const t = (...pairs: [string, string][]) => pairs.map(([kana, romaji]) => ({ text: kana, kana, romaji }))
  it('ogni frase accetta il romaji mostrato, anche senza spazi e punteggiatura', () => {
    const refused = mine.filter((tokens) => {
      const shown = tokens.map((x) => x.romaji)
      return !isSentenceRomajiCorrect(tokens, shown.join(' ')) || !isSentenceRomajiCorrect(tokens, shown.join('').replace(/[^a-z]/g, '').toUpperCase())
    })
    expect(refused).toEqual([])
  })
  it('accetta le particelle scritte come in kana e le grafie equivalenti', () => {
    const where = t(['トイレ', 'toire'], ['は', 'wa'], ['どこ', 'doko'], ['です', 'desu'], ['か', 'ka?'])
    expect(isSentenceRomajiCorrect(where, 'Toire ha doko desu ka')).toBe(true)
    expect(isSentenceRomajiCorrect(t(['こんにちは', 'konnichiwa']), 'konnichiha')).toBe(true)
    expect(isSentenceRomajiCorrect(t(['ありがとう', 'arigatou']), 'arigatō')).toBe(true)
    expect(isSentenceRomajiCorrect(t(['しゅっちょう', 'shucchou']), 'syuttyou')).toBe(true)
    expect(isSentenceRomajiCorrect(t(['まって', 'matte']), 'matte')).toBe(true)
    expect(isSentenceRomajiCorrect(t(['みず', 'mizu'], ['を', 'o']), 'mizu wo')).toBe(true)
  })
  it('accetta il romaji di ogni riga delle letture e dice fin dove è giusta', () => {
    const rows = readings.flatMap((r) => r.sentences.map((s) => s.tokens))
    expect(rows.filter((tokens) => !isSentenceRomajiCorrect(tokens, tokens.map((x) => x.romaji).join(' ')))).toEqual([])
    const line = t(['まいあさ', 'maiasa'], ['ろくじ', 'rokuji'], ['に', 'ni'], ['おきます', 'okimasu.'])
    expect(correctWords(line, 'maiasa rokuji de okimasu')).toBe(2)
    expect(correctWords(line, 'boh')).toBe(0)
    expect(correctWords(line, 'maiasa rokuji ni okimasu ne')).toBe(4)
  })
  it('rifiuta parole sbagliate, vocali corte e risposte vuote', () => {
    expect(isSentenceRomajiCorrect(t(['おばあさん', 'obaasan']), 'obasan')).toBe(false)
    expect(isSentenceRomajiCorrect(t(['これ', 'kore'], ['は', 'wa']), 'sore wa')).toBe(false)
    expect(isSentenceRomajiCorrect(t(['はい', 'hai']), ' ')).toBe(false)
  })
})
