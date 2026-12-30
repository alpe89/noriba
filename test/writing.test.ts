import { describe, expect, it } from 'vitest'
import { decks } from '../src/content/ja/index.ts'
import { loadStrokes } from '../src/content/ja/script.ts'
import { judgeStroke, pickWriting, strokePoints, type Point } from '../src/domain/writing.ts'

const all = Object.entries(await loadStrokes()).map(([char, paths]) => ({ char, strokes: paths.map(strokePoints) }))
const of = (char: string) => all.find((c) => c.char === char)!.strokes
const length = (s: Point[]) => s.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - s[i - 1]![0], p[1] - s[i - 1]![1]) : 0), 0)
/** Una mano incerta: tratto spostato, ingrandito e ondulato. */
const wobbly = (s: Point[], seed: number): Point[] =>
  s.map(([x, y], i) => [
    54 + (x - 54) * (0.92 + (seed % 3) * 0.08) + Math.sin(seed) * 7 + Math.sin(i * 0.9 + seed) * 1.5,
    54 + (y - 54) * (0.92 + (seed % 3) * 0.08) + Math.cos(seed) * 7 + Math.cos(i * 1.1 + seed) * 1.5,
  ])

describe('scrittura a mano', () => {
  it('legge i tracciati: か ha tre tratti che partono dove li disegna KanjiVG', () => {
    expect(of('か')).toHaveLength(3)
    expect(of('か')[1]![0]).toEqual([48.5, 17.5])
  })
  it('accetta ogni tratto di ogni carattere anche scritto da una mano incerta', () => {
    const refused = all.flatMap(({ char, strokes }, c) =>
      strokes.flatMap((s, i) => [0, 1, 2, 3].flatMap((k) => {
        const verdict = judgeStroke(wobbly(s, c + i + k), strokes, i)
        return verdict === 'ok' ? [] : [`${char}${i + 1} ${verdict}`]
      })))
    const total = all.reduce((n, c) => n + c.strokes.length * 4, 0)
    expect(refused.length / total, refused.slice(0, 30).join(', ')).toBeLessThan(0.02)
  })
  it('riconosce i tratti disegnati al contrario', () => {
    const long = all.flatMap(({ strokes }) => strokes.flatMap((s, i) => (length(s) > 20 ? [{ strokes, s, i }] : [])))
    const accepted = long.filter(({ strokes, s, i }) => judgeStroke([...s].reverse(), strokes, i) === 'ok')
    expect(accepted.length / long.length).toBeLessThan(0.02)
    expect(judgeStroke([...of('一')[0]!].reverse(), of('一'), 0)).toBe('reversed')
  })
  it('segnala l’ordine sbagliato', () => {
    const swapped = all.flatMap(({ strokes }) => strokes.slice(0, -1).map((_, i) => judgeStroke(strokes[i + 1]!, strokes, i)))
    expect(swapped.filter((v) => v === 'ok').length / swapped.length).toBeLessThan(0.02)
    expect(judgeStroke(of('三')[1]!, of('三'), 0)).toBe('order')
  })
  it('rifiuta uno scarabocchio', () => {
    expect(judgeStroke([[10, 10], [100, 12], [10, 90], [100, 95]], of('い'), 0)).toBe('shape')
    expect(judgeStroke([[50, 50]], of('か'), 0)).toBe('shape')
  })
  it('ogni kana, kanji e parola da scrivere ha i suoi tratti', async () => {
    const strokes = await loadStrokes()
    const text = decks.flatMap((d) => d.items.map((i) =>
      i.kind === 'kana' || i.kind === 'kanji' ? i.char : i.kind === 'vocab' ? i.reading.split('・')[0]!.replace('～', '') : '')).join('')
    expect([...new Set(text)].filter((c) => !strokes[c])).toEqual([])
  })
  it('propone prima ciò che non hai ancora scritto a memoria', () => {
    const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
    expect(pickWriting(pool, new Set(['a', 'c']), 3).slice(0, 2).map((i) => i.id)).toEqual(['b', 'd'])
  })
})
