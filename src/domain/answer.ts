import { correctEnglishWords, foldEnglish, sameEnglish } from './english.ts'
import type { KanaItem, PhraseItem, Token, VocabItem } from './types.ts'

/** Le frasi inglesi non hanno romaji: si confrontano parola per parola. */
const isEnglish = (tokens: Token[]) => tokens.every((t) => !t.romaji)

/** La frase come si scrive, con gli spazi solo dove servono. */
export const plainText = (tokens: Token[]) => tokens.map((t) => t.text).join(isEnglish(tokens) ? ' ' : '')

/** Quello che la voce pronuncia per un vocabolo. */
export const spokenWord = (v: VocabItem) => (v.example ? v.word : v.reading.split('・')[0]!.replace('～', ''))

const tileKey = (t: Token) => (t.romaji ? t.text : t.kana)

export const isClozeCorrect = (item: VocabItem, answer: string) =>
  item.example !== undefined && sameEnglish(item.example.answer, answer)

export const normalizeRomaji = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

export const isRomajiCorrect = (item: KanaItem, answer: string) =>
  item.accepted.includes(normalizeRomaji(answer))

export function shuffle<T>(xs: T[], random: () => number = Math.random): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/** Le tessere per comporre una frase: le sue parole più due prese da frasi vicine. */
export function phraseTiles(target: PhraseItem, pool: PhraseItem[], random: () => number = Math.random): Token[] {
  const used = new Set(target.tokens.map(tileKey))
  const extra: Token[] = []
  for (const t of shuffle(pool.filter((p) => p.lesson === target.lesson).flatMap((p) => p.tokens), random)) {
    if (extra.length === 2) break
    if (used.has(tileKey(t))) continue
    used.add(tileKey(t))
    extra.push(t)
  }
  return shuffle([...target.tokens, ...extra], random)
}

export const isPhraseCorrect = (target: PhraseItem, built: Token[]) =>
  built.length === target.tokens.length && built.every((t, i) => tileKey(t) === tileKey(target.tokens[i]!))

const MACRONS: Record<string, string> = { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ei', ō: 'ou' }

/** Porta a una sola forma i modi comuni di scrivere lo stesso suono: shi e si, ō e ou, shimbun e shinbun. */
const foldRomaji = (s: string) =>
  normalizeRomaji(s.toLowerCase().normalize('NFC').replace(/[āīūēō]/g, (c) => MACRONS[c]!))
    .replace(/oo/g, 'ou').replace(/ee/g, 'ei')
    .replace(/sy/g, 'sh').replace(/ty/g, 'ch').replace(/[zj]y/g, 'j').replace(/tch/g, 'cch')
    .replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/tch/g, 'cch').replace(/tu/g, 'tsu').replace(/zi/g, 'ji')
    .replace(/(?<![sc])hu/g, 'fu').replace(/m(?=[bpm])/g, 'n')

/** Una parola può finire con una particella che si legge in un modo e si scrive in un altro: は, へ, を. */
function tokenRomaji({ kana, romaji }: Token): string[] {
  const said = normalizeRomaji(romaji)
  const last = kana.replace(/[^\p{L}ー]/gu, '').at(-1)
  if (last === 'は' && said.endsWith('wa')) return [said, `${said.slice(0, -2)}ha`]
  if (last === 'を' && said.endsWith('o')) return [said, `${said.replace(/w?o$/, '')}wo`]
  if (last === 'へ' && said.endsWith('e')) return [said, `${said.replace(/h?e$/, '')}he`]
  return [said]
}

const spellings = (tokens: Token[]) =>
  tokens.reduce<string[]>((all, t) => all.flatMap((a) => tokenRomaji(t).map((r) => a + r)), ['']).map(foldRomaji)

/** Confronta una frase scritta, in romaji o in inglese, senza badare a spazi, maiuscole e punteggiatura. */
export function isSentenceCorrect(tokens: Token[], answer: string): boolean {
  if (isEnglish(tokens)) return sameEnglish(plainText(tokens), answer)
  const typed = foldRomaji(answer)
  return typed !== '' && spellings(tokens).includes(typed)
}

/** Quante parole sono giuste dall'inizio: dice dove guardare senza dare la soluzione. */
export function correctWords(tokens: Token[], answer: string): number {
  if (isEnglish(tokens)) return correctEnglishWords(tokens.map((t) => t.text), answer)
  const typed = foldRomaji(answer)
  for (let n = tokens.length; n > 0; n--) if (spellings(tokens.slice(0, n)).some((s) => typed.startsWith(s))) return n
  return 0
}

const normalizeSpeech = (s: string) =>
  s.replace(/[^\p{L}\p{N}ー]/gu, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Confronta ciò che il browser ha sentito con la frase, scritta in kanji o tutta in kana. */
export function heardMatches(tokens: Token[], heard: string): boolean {
  if (isEnglish(tokens)) return foldEnglish(plainText(tokens)) === foldEnglish(heard)
  const h = normalizeSpeech(heard)
  return [tokens.map((t) => t.text), tokens.map((t) => t.kana)].some((x) => normalizeSpeech(x.join('')) === h)
}

/** Una parola giusta e tre sbagliate, preferendo quelle dello stesso tema. */
export function listeningOptions(
  target: VocabItem,
  pool: VocabItem[],
  random: () => number = Math.random,
): VocabItem[] {
  const options = [target]
  const candidates = [
    ...shuffle(pool.filter((v) => v.theme === target.theme), random),
    ...shuffle(pool.filter((v) => v.theme !== target.theme), random),
  ]
  for (const c of candidates) {
    if (options.length === 4) break
    // Omofoni e sinonimi renderebbero la domanda ambigua.
    if (options.some((o) => o.reading === c.reading || o.it === c.it)) continue
    options.push(c)
  }
  return shuffle(options, random)
}
