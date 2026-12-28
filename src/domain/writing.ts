import { shuffle } from './answer.ts'

export type Point = readonly [x: number, y: number]

const SAMPLES = 24

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const lengthOf = (points: Point[]) => points.reduce((n, p, i) => (i ? n + distance(points[i - 1]!, p) : 0), 0)

/** Ridistribuisce i punti a distanza costante, così due tratti si confrontano punto per punto. */
export function resample(points: Point[], count = SAMPLES): Point[] {
  const total = lengthOf(points)
  if (points.length < 2 || total === 0) return Array.from({ length: count }, () => points[0] ?? [0, 0])
  const out: Point[] = [points[0]!]
  let walked = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!]
    const step = distance(a, b)
    while (out.length < count - 1 && walked + step >= (total * out.length) / (count - 1)) {
      const t = ((total * out.length) / (count - 1) - walked) / step
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
    walked += step
  }
  while (out.length < count) out.push(points.at(-1)!)
  return out
}

/** Punti di un tracciato KanjiVG, che usa solo M, C e S in forma assoluta o relativa. */
export function strokePoints(path: string): Point[] {
  const points: Point[] = []
  let at: Point = [0, 0]
  let handle: Point | undefined
  for (const [, command, args] of path.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args!.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    const kind = command!.toUpperCase()
    const size = { M: 2, C: 6, S: 4 }[kind]
    if (!size) throw new Error(`Comando non previsto nel tracciato: ${command}`)
    for (let i = 0; i + size <= n.length; i += size) {
      const [ox, oy] = command === kind ? [0, 0] : at
      const p = (k: number): Point => [ox + n[i + k]!, oy + n[i + k + 1]!]
      if (kind === 'M') {
        at = p(0)
        points.push(at)
        continue
      }
      const start = at
      const c1: Point = kind === 'C' ? p(0) : handle ? [2 * at[0] - handle[0], 2 * at[1] - handle[1]] : at
      const c2 = p(size - 4)
      const end = p(size - 2)
      for (let s = 1; s <= 12; s++) {
        const t = s / 12
        const u = 1 - t
        const bezier = (axis: 0 | 1) =>
          u ** 3 * start[axis] + 3 * u * u * t * c1[axis] + 3 * u * t * t * c2[axis] + t ** 3 * end[axis]
        points.push([bezier(0), bezier(1)])
      }
      handle = c2
      at = end
    }
  }
  return resample(points)
}

const centre = (points: Point[]): Point => [
  points.reduce((n, p) => n + p[0], 0) / points.length,
  points.reduce((n, p) => n + p[1], 0) / points.length,
]

/** Quanto un tratto somiglia al modello: 0 è identico, undefined è fuori tolleranza. */
function similarity(drawn: Point[], model: Point[]): number | undefined {
  const [a, b] = [resample(drawn), resample(model)]
  const [la, lb] = [lengthOf(drawn), lengthOf(model)]
  const [ca, cb] = [centre(a), centre(b)]
  const offset = distance(ca, cb)
  const shape = a.reduce((n, p, i) => n + distance([p[0] - ca[0], p[1] - ca[1]], [b[i]![0] - cb[0], b[i]![1] - cb[1]]), 0) / a.length
  // A mano libera nessuno centra il foglio al millimetro: contano forma e verso, la posizione è più larga.
  if (offset > 22 || shape > 6 + lb * 0.08) return undefined
  if (la < lb * 0.45 - 4 || la > lb * 1.8 + 24) return undefined
  const chord = (x: Point[]): Point => [x.at(-1)![0] - x[0]![0], x.at(-1)![1] - x[0]![1]]
  const [va, vb] = [chord(a), chord(b)]
  const [na, nb] = [Math.hypot(...va), Math.hypot(...vb)]
  if (nb > lb * 0.4 && (va[0] * vb[0] + va[1] * vb[1]) < (lb < 20 ? 0.2 : 0.5) * na * nb) return undefined
  return offset * 0.7 + shape
}

export type StrokeVerdict = 'ok' | 'reversed' | 'order' | 'shape'

/** Giudica il tratto disegnato sapendo quale ci si aspetta (`at`) e quali mancano ancora. */
export function judgeStroke(drawn: Point[], strokes: Point[][], at: number): StrokeVerdict {
  const expected = strokes[at]!
  const own = similarity(drawn, expected)
  const others = strokes.slice(at + 1).flatMap((s) => similarity(drawn, s) ?? [])
  const best = Math.min(...others)
  if (own !== undefined) return best < own * 0.5 ? 'order' : 'ok'
  if (similarity([...drawn].reverse(), expected) !== undefined) return 'reversed'
  return others.length ? 'order' : 'shape'
}

/** Prima ciò che non è ancora stato scritto a memoria, nell'ordine di studio, poi un ripasso a caso. */
export function pickWriting<T extends { id: string }>(
  pool: T[], written: ReadonlySet<string>, count: number, random: () => number = Math.random,
): T[] {
  const fresh = pool.filter((i) => !written.has(i.id))
  const known = shuffle(pool.filter((i) => written.has(i.id)), random)
  return [...fresh, ...known].slice(0, count)
}
