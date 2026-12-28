// Genera i JSON di src/content/ja/generated a partire da data/.
// Uso: node scripts/build-content.mjs
// I tratti vengono scaricati da KanjiVG solo se mancano nel file già generato.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { hiraganaChars, katakanaChars, toKatakana } from '../src/content/ja/kana.ts'
import { align } from './align.mjs'
import { toRomaji } from '../src/content/ja/romaji.ts'

const OUT = 'src/content/ja/generated'
mkdirSync(OUT, { recursive: true })
const lines = (file) => readFileSync(file, 'utf8').trim().split('\n')

function parseCsv(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.slice(1)
}

// Voci della lista di partenza sbagliate, doppie o inutilizzabili così come sono.
const FIX = {
  40: { word: 'ある', reading: 'ある' }, // di norma si scrive in kana
  70: { word: 'いる', reading: 'いる' },
  210: { word: 'きれい', reading: 'きれい' },
  43: { word: 'いい', reading: 'いい' },
  109: { word: '叔父さん', reading: 'おじさん' },
  127: { word: '叔母さん', reading: 'おばさん' },
  211: { word: 'キロ', reading: 'キロ', key: 'キログラム' },
  212: { word: 'キロメートル', reading: 'キロメートル' },
  450: { word: '十', reading: 'とお' },
  487: { word: '何', reading: 'なに・なん', key: 'なに' },
  48: { word: '行く', reading: 'いく' },
  681: { word: 'ゆっくり', reading: 'ゆっくり' },
  696: { word: 'ラジカセ', reading: 'ラジカセ' },
}

const source = parseCsv(readFileSync('data/source/n5.csv', 'utf8'))
const first = (s) => s.split(';')[0].trim()
const seen = new Set()
const words = []
for (const line of lines('data/it/vocab-n5.txt')) {
  const [, index, theme, priority, it] = line.match(/^(\d+) (\w) (\d) (.+)$/)
  if (theme === 'X') continue
  const [expression, rawReading] = source[index]
  const fix = FIX[index] ?? {}
  const word = fix.word ?? first(expression)
  const reading = fix.reading ?? first(rawReading).replace(/\s*\(する\)/, '')
  const id = `ja:vocab:${word}:${fix.key ?? reading}`
  if (seen.has(id)) throw new Error(`Id doppio: ${id}`)
  seen.add(id)
  words.push({ id, word, reading, it, theme, priority: Number(priority) })
}

// Prima le parole essenziali, alternando i temi: parole troppo simili
// studiate insieme (tutti i giorni, tutti i colori) si confondono tra loro.
const ordered = []
for (const priority of [1, 2, 3]) {
  const byTheme = Map.groupBy(words.filter((w) => w.priority === priority), (w) => w.theme)
  const queues = [...byTheme.values()]
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) ordered.push(q.shift())
}
const vocab = ordered.map(({ priority, ...w }) => w)

const kanji = lines('data/it/kanji-n5.txt').map((line) => {
  const [char, it, on, kun] = line.split('|')
  const split = (s) => (s ? s.split(' ') : [])
  const examples = ordered
    .filter((w) => w.word.includes(char) && w.word !== char && !w.word.includes('～'))
    .slice(0, 3).map(({ word, reading, it }) => ({ word, reading, it }))
  return { id: `ja:kanji:${char}`, char, it, on: split(on), kun: split(kun), examples }
})

// Token: `漢字[かな]{romaji}=glossa`. L'asterisco davanti segna una particella.
function parseToken(raw) {
  const [body, gloss] = raw.split('=')
  const m = body.match(/^(\*?)([^[{]+)(?:\[([^\]]+)\])?(?:\{([^}]+)\})?$/)
  if (!m) throw new Error(`Token non valido: ${raw}`)
  const [, star, text, reading, romaji] = m
  if (/\p{Script=Han}/u.test(text) && !reading) throw new Error(`Manca la lettura: ${raw}`)
  const kana = reading ?? text.replace(/[。、]$/, '')
  const pause = text.endsWith('。') ? '.' : text.endsWith('、') ? ',' : ''
  return { text, kana, romaji: (romaji ?? toRomaji(kana, star === '*')) + pause, ...(gloss && { gloss }) }
}
// Le glosse possono contenere spazi: un token nuovo inizia solo dove c'è del giapponese.
const JA = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]'
const parseTokens = (s) => s.trim().split(new RegExp(` (?=\\*?${JA})`, 'u')).map(parseToken)
const sections = (file) =>
  readFileSync(file, 'utf8').trim().split(/^# /m).slice(1).map((block) => {
    const [head, ...body] = block.trim().split('\n')
    const [id, title, goal, extra] = head.split(' | ')
    return { id, title, goal, ...(extra && { extra }), body }
  })

const phrases = []
const lessons = sections('data/it/lessons.txt').map(({ body, ...lesson }) => {
  const grammar = body.filter((l) => l.startsWith('> ')).map((l) => {
    const [title, text] = l.slice(2).split(' :: ')
    return { title, text }
  })
  for (const line of body.filter((l) => l.startsWith('- '))) {
    const [it, ja] = line.slice(2).split(' | ')
    const tokens = parseTokens(ja)
    if (tokens.some((t) => !t.gloss)) throw new Error(`Manca una glossa: ${line}`)
    const id = `ja:phrase:${tokens.map((t) => t.text).join('')}`
    if (phrases.some((p) => p.id === id)) throw new Error(`Frase doppia: ${id}`)
    phrases.push({ id, lesson: lesson.id, it, tokens })
  }
  return { ...lesson, grammar }
})
const dialogues = sections('data/it/dialogues.txt').map(({ body, goal: scene, ...d }) => ({
  ...d,
  scene,
  lines: body.map((line) => {
    const [it, ja] = line.slice(2).split(' | ')
    return { mine: line.startsWith('>'), it, tokens: parseTokens(ja) }
  }),
}))

const sourceReadings = new Map(
  lines('data/source/kanjidic-readings.txt').map((line) => {
    const [char, on, kun] = line.split('|')
    const split = (s) => (s ? s.split(' ') : [])
    return [char, { on: split(on), kun: split(kun) }]
  }),
)
const readingsOf = (char) => {
  const r = sourceReadings.get(char)
  if (!r) throw new Error(`Kanji senza letture in data/: ${char}`)
  // 日 si legge に solo in 日本: KANJIDIC la elenca tra le letture dei nomi.
  return [...r.on, ...r.kun, ...(char === '日' ? ['に'] : [])]
}
// Ogni token dei testi porta anche la lettura carattere per carattere.
const withChars = (token) => {
  const text = token.text.replace(/[。、]$/, '')
  const chars = align(text, token.kana, readingsOf)
  if (!chars) whole.push(`${text} ${token.kana}`)
  if (!chars) return { ...token, chars: [...text].map((char) => ({ char })) }
  const units = joinKana(chars)
  const particle = token.romaji.replace(/[.,]$/, '') !== toRomaji(token.kana)
  return {
    ...token,
    chars: units.map(([char, kana], i) => {
      const next = units[i + 1]?.[1] ?? ''
      // Una っ finale raddoppia la consonante dopo: 一匹 è i-p + piki.
      const romaji = kana.endsWith('っ') && next
        ? toRomaji(kana + next).slice(0, -toRomaji(next).length)
        : toRomaji(kana, particle)
      return { char, kana, romaji }
    }),
  }
}
// In kana, ゃ e ー si leggono con il segno prima, っ con quello dopo.
function joinKana(chars) {
  const out = []
  for (const [char, kana] of chars) {
    const prev = out.at(-1)
    const joins = prev && char === kana && prev[0] === prev[1] && (/^[ゃゅょャュョァィゥェォー]$/.test(char) || /^[っッ]$/.test(prev[0]))
    if (joins) prev[0] = prev[1] += char
    else out.push([char, kana])
  }
  return out
}
const whole = []
const readings = sections('data/it/readings.txt').map(({ id, title, goal: level, extra, body }) => ({
  id,
  title,
  level,
  heading: parseTokens(extra).map(withChars),
  sentences: body.filter((l) => l.startsWith('- ')).map((l) => {
    const [it, ja] = l.slice(2).split(' | ')
    const tokens = parseTokens(ja)
    if (tokens.some((t) => !t.gloss)) throw new Error(`Manca una glossa: ${l}`)
    return { it, tokens: tokens.map(withChars) }
  }),
  questions: body.filter((l) => l.startsWith('? ')).map((l) => {
    const [question, ...options] = l.slice(2).split(' | ')
    return { question, options }
  }),
}))

const glossary = [...kanji, ...lines('data/it/kanji-extra.txt').map((line) => {
  const [char, it] = line.split('|')
  const { on, kun } = sourceReadings.get(char)
  return { char, it, on: on.map(toKatakana), kun: kun.slice(0, 4) }
})].map(({ char, it, on, kun }) => ({ char, it, on, kun }))

const strokesFile = `${OUT}/strokes.json`
const strokes = existsSync(strokesFile) ? JSON.parse(readFileSync(strokesFile, 'utf8')) : {}
// I kana piccoli e il segno di vocale lunga servono per scrivere le parole.
const smallKana = [...'ゃゅょっャュョッァィゥェォー']
const wanted = [...hiraganaChars, ...katakanaChars, ...smallKana, ...glossary.map((k) => k.char)].filter((c) => [...c].length === 1)
for (const char of wanted) {
  if (strokes[char]) continue
  const code = char.codePointAt(0).toString(16).padStart(5, '0')
  const res = await fetch(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${code}.svg`)
  if (!res.ok) throw new Error(`KanjiVG ${char}: ${res.status}`)
  strokes[char] = [...(await res.text()).matchAll(/<path[^>]* d="([^"]+)"/g)].map((m) => m[1])
}

const write = (name, items) =>
  writeFileSync(`${OUT}/${name}.json`, '[\n' + items.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n')
write('vocab', vocab)
write('kanji', kanji)
write('lessons', lessons)
write('phrases', phrases)
write('dialogues', dialogues)
write('readings', readings)
write('glossary', glossary)
writeFileSync(strokesFile, '{\n' + wanted.map((c) => `${JSON.stringify(c)}:${JSON.stringify(strokes[c])}`).join(',\n') + '\n}\n')
console.log({ vocab: vocab.length, kanji: kanji.length, lessons: lessons.length, phrases: phrases.length, dialogues: dialogues.length, readings: readings.length, glossary: glossary.length, strokes: wanted.length })
console.log('Parole con lettura solo intera:', [...new Set(whole)].join(', '))
