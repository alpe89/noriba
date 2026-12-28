import type { KanaItem, VocabItem } from './types.ts'

export const normalizeRomaji = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

export const isRomajiCorrect = (item: KanaItem, answer: string) =>
  item.accepted.includes(normalizeRomaji(answer))

/** Una parola giusta e tre sbagliate, preferendo quelle dello stesso tema. */
export function listeningOptions(
  target: VocabItem,
  pool: VocabItem[],
  random: () => number = Math.random,
): VocabItem[] {
  const shuffle = <T,>(xs: T[]) => {
    const a = [...xs]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[a[i], a[j]] = [a[j]!, a[i]!]
    }
    return a
  }
  const options = [target]
  const candidates = [
    ...shuffle(pool.filter((v) => v.theme === target.theme)),
    ...shuffle(pool.filter((v) => v.theme !== target.theme)),
  ]
  for (const c of candidates) {
    if (options.length === 4) break
    // Omofoni e sinonimi renderebbero la domanda ambigua.
    if (options.some((o) => o.reading === c.reading || o.it === c.it)) continue
    options.push(c)
  }
  return shuffle(options)
}
