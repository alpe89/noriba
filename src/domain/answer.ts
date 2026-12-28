import type { KanaItem, PhraseItem, Token, VocabItem } from './types.ts'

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

/** Le tessere per comporre una frase: le sue parole più due di disturbo, prese da `others`. */
export function sentenceTiles(tokens: Token[], others: Token[], random: () => number = Math.random): Token[] {
  const used = new Set(tokens.map((t) => t.text))
  const extra: Token[] = []
  for (const t of shuffle(others, random)) {
    if (extra.length === 2) break
    if (used.has(t.text)) continue
    used.add(t.text)
    extra.push(t)
  }
  return shuffle([...tokens, ...extra], random)
}

/** Nello studio il disturbo viene dalle frasi della stessa lezione. */
export const phraseTiles = (target: PhraseItem, pool: PhraseItem[], random?: () => number): Token[] =>
  sentenceTiles(target.tokens, pool.filter((p) => p.lesson === target.lesson).flatMap((p) => p.tokens), random)

export const isPhraseCorrect = (target: { tokens: Token[] }, built: Token[]) =>
  built.length === target.tokens.length && built.every((t, i) => t.text === target.tokens[i]!.text)

const normalizeSpeech = (s: string) =>
  s.replace(/[^\p{L}\p{N}ー]/gu, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Confronta ciò che il browser ha sentito con la frase, scritta in kanji o tutta in kana. */
export function heardMatches(tokens: Token[], heard: string): boolean {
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
