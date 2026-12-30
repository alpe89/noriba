// Genera i JSON di src/content/en/generated a partire da data/en/<livello>/.
// Uso: node scripts/build-english.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dictionary } from 'cmu-pronouncing-dictionary'

const OUT = 'src/content/en/generated'
mkdirSync(OUT, { recursive: true })
const LEVELS = ['a2', 'b1', 'b2', 'c1', 'c2']
// Pronunce da correggere a mano: il dizionario fonde alcune vocali o riguarda un altro senso della parola.
const IPA = JSON.parse(readFileSync('data/en/ipa.json', 'utf8'))
const VOWELS = {
  AA: 'ɑ', AE: 'æ', AH: 'ʌ', AO: 'ɔ', AW: 'aʊ', AY: 'aɪ', EH: 'e', ER: 'ɝ', EY: 'eɪ', IH: 'ɪ', IY: 'i', OW: 'oʊ', OY: 'ɔɪ', UH: 'ʊ', UW: 'u',
}
const CONSONANTS = {
  B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'r',
  S: 's', SH: 'ʃ', T: 't', TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ',
}
// Gruppi di consonanti con cui può cominciare una sillaba: decidono dove va l'accento.
const ONSETS = new Set(('P R,P L,B R,B L,T R,D R,K R,K L,G R,G L,F R,F L,TH R,SH R,T W,D W,K W,G W,S P,S T,S K,S M,S N,S W,S L,S F,'
  + 'S P R,S P L,S T R,S K R,S K W,P Y,B Y,K Y,M Y,F Y,V Y,HH Y,N Y').split(','))

/** Da ARPABET all'alfabeto fonetico, segnando solo l'accento principale. */
function toIpa(arpabet) {
  const phones = arpabet.split(' ')
  const isVowel = (p) => /\d$/.test(p)
  const stressed = phones.findIndex((p) => p.endsWith('1'))
  let at = phones.filter(isVowel).length > 1 ? stressed : -1
  while (at > 0 && !isVowel(phones[at - 1])) {
    const onset = phones.slice(at - 1, stressed)
    if (onset.length === 1 ? onset[0] === 'NG' : !ONSETS.has(onset.join(' '))) break
    at--
  }
  return phones.map((p, i) => {
    const base = p.replace(/\d/, '')
    return (i === at ? 'ˈ' : '') + (p === 'AH0' ? 'ə' : p === 'ER0' ? 'ɚ' : VOWELS[base] ?? CONSONANTS[base])
  }).join('')
}

function reading(word) {
  const one = (w) => IPA[w] ?? toIpa(dictionary[w] ?? fail('manca la pronuncia', word))
  return `/${IPA[word] ?? word.toLowerCase().split(/[ -]/).map(one).join(' ')}/`
}

const fail = (where, line) => { throw new Error(`${where}: ${line}`) }

/** Parole che restano maiuscole anche quando non aprono la frase. */
const PROPER = /^(I|I'm|I've|I'd|I'll|English|Mr|Mrs|Emma|Tom|Leo|Sara|Dental)$/
const strip = (w) => w.replace(/^["“]+|[.,!?;:"”]+$/g, '')
const token = (text, i, gloss) => {
  const bare = strip(text)
  return { text, kana: i === 0 && !PROPER.test(bare) ? bare[0].toLowerCase() + bare.slice(1) : bare, romaji: '', ...(gloss && { gloss }) }
}
const words = (s) => s.trim().split(/\s+/).map((w, i) => token(w, i))

/** Testo con glosse: {parole inglesi=traduzione}, con la punteggiatura attaccata fuori. */
function glossed(s) {
  const out = []
  for (const m of s.trim().matchAll(/(["“]?)\{([^=}]+)=([^}]+)\}(\S*)|(\S+)/g)) {
    out.push(m[2] ? token(m[1] + m[2] + m[4], out.length, m[3]) : token(m[5], out.length))
  }
  return out.map((t) => ({ ...t, chars: [] }))
}

const vocab = [], lessons = [], phrases = [], dialogues = [], readings = []
for (const level of LEVELS) {
  const read = (name) => {
    const file = `data/en/${level}/${name}.txt`
    return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()) : []
  }
  let theme = ''
  for (const line of read('vocab')) {
    if (line.startsWith('# ')) { theme = line.slice(2); continue }
    const [word, it, sentence, sentenceIt] = line.split(' | ')
    const m = sentence?.match(/^([^[]*)\[([^[\]]+)\]([^[]*)$/)
    if (!m || !sentenceIt) fail('vocab', line)
    vocab.push({
      id: `en:vocab:${word}`, level, word, reading: reading(word), it, theme: `${level}:${theme}`,
      example: { before: m[1], answer: m[2], after: m[3], it: sentenceIt },
    })
  }
  let lesson
  for (const line of read('lessons')) {
    if (line.startsWith('# ')) {
      const [id, title, goal] = line.slice(2).split(' | ')
      lesson = { id: `${level}-${id}`, title, goal, level: level.toUpperCase(), grammar: [] }
      lessons.push(lesson)
    } else if (line.startsWith('> ')) {
      const [title, text] = line.slice(2).split(' :: ')
      if (!text) fail('lessons', line)
      lesson.grammar.push({ title, text })
    } else {
      const [it, en] = line.slice(2).split(' | ')
      if (!en) fail('lessons', line)
      const n = phrases.filter((p) => p.lesson === lesson.id).length + 1
      phrases.push({ id: `en:phrase:${lesson.id}:${n}`, lesson: lesson.id, it, tokens: words(en) })
    }
  }
  let dialogue
  for (const line of read('dialogues')) {
    if (line.startsWith('# ')) {
      const [id, title, scene] = line.slice(2).split(' | ')
      dialogue = { id: `${level}-${id}`, title, scene: `${level.toUpperCase()}. ${scene}`, lines: [] }
      dialogues.push(dialogue)
    } else {
      const [it, en] = line.slice(2).split(' | ')
      if (!en) fail('dialogues', line)
      dialogue.lines.push({ mine: line[0] === '>', it, tokens: words(en) })
    }
  }
  let text
  for (const line of read('readings')) {
    const rest = line.slice(2).split(' | ')
    if (line[0] === '#') {
      const [id, title, label, heading] = rest
      text = { id: `${level}-${id}`, title, level: `Livello ${label}`, heading: glossed(heading), sentences: [], questions: [] }
      readings.push(text)
    } else if (line[0] === '-') {
      if (rest.length !== 2) fail('readings', line)
      text.sentences.push({ it: rest[0], tokens: glossed(rest[1]) })
    } else text.questions.push({ question: rest[0], options: rest.slice(1) })
  }
}

for (const [name, list] of Object.entries({ vocab, lessons, phrases, dialogues, readings })) {
  const ids = list.map((x) => x.id)
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (twice.length) throw new Error(`${name}, id doppi: ${twice.join(', ')}`)
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(list))
  console.log(name, list.length)
}
