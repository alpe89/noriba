// Confronto di frasi inglesi scritte o dette: contano le parole, non maiuscole, punteggiatura o contrazioni.
const PARTICIPLE = '(?:been|got|had|gone|done|left|lost|seen|taken|given|known|become|begun|started|finished|arrived|moved|changed|worked|lived|stopped|forgotten|broken|written|come|met|bought|found|told|said|made it)'
const ADVERB = '(?:(?:just|already|never|ever|always|recently|finally|only|also|not) )?'

const RULES: [RegExp, string][] = [
  [/\bcannot\b/g, 'can not'],
  [/\bcan't\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/n't\b/g, ' not'],
  [/\blet's\b/g, 'let us'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  // She's been = she has been, she's late = she is late.
  [new RegExp(`'s (?=${ADVERB}${PARTICIPLE}\\b)`, 'g'), ' has '],
  [/\b(it|he|she|that|there|here|what|who|where|when|how|everything|everyone|something|nothing)'s\b/g, '$1 is'],
  [new RegExp(`'d (?=better\\b|${ADVERB}${PARTICIPLE}\\b)`, 'g'), ' had '],
  [/'d\b/g, ' would'],
]

export function foldEnglish(text: string): string {
  let s = text.toLowerCase().replace(/[’‘`]/g, "'").replace(/[-–—]/g, ' ').replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim()
  for (const [from, to] of RULES) s = s.replace(from, to)
  return s.replace(/'/g, '').replace(/\s+/g, ' ').trim()
}

export const sameEnglish = (a: string, b: string) => foldEnglish(a) !== '' && foldEnglish(a) === foldEnglish(b)

/** Quante parole della frase sono giuste dall'inizio. */
export function correctEnglishWords(words: string[], answer: string): number {
  const typed = `${foldEnglish(answer)} `
  for (let n = words.length; n > 0; n--) if (typed.startsWith(`${foldEnglish(words.slice(0, n).join(' '))} `)) return n
  return 0
}
