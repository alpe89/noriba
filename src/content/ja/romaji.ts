import { hiragana } from './kana.ts'

const MAP = new Map(hiragana.map((k) => [k.char, k.romaji]))
const PARTICLES: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' }

const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Hepburn che segue le grafie in kana (ou, non ō). `particle` rende は, へ e を come si pronunciano. */
export function toRomaji(kana: string, particle = false): string {
  if (particle && PARTICLES[kana]) return PARTICLES[kana]
  const text = toHiragana(kana)
  let out = ''
  let double = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (c === 'っ') {
      double = true
      continue
    }
    if (c === 'ー') {
      out += out.at(-1) ?? ''
      continue
    }
    const pair = MAP.get(text.slice(i, i + 2))
    // Sillabe delle parole straniere, come ティ e フォ.
    const small = 'ぁぃぅぇぉ'.indexOf(text[i + 1] ?? '-')
    let r = pair ?? MAP.get(c)
    if (!r) throw new Error(`Kana non riconosciuto: ${c} in ${kana}`)
    if (pair) i++
    else if (small >= 0) {
      r = r.slice(0, -1) + 'aiueo'[small]
      i++
    }
    if (double) {
      r = (r.startsWith('ch') ? 't' : r[0]!) + r
      double = false
    }
    // Apostrofo tra ん e vocale: きんえん è kin'en, non kinen.
    if (out.endsWith('n') && text[i - (pair ? 2 : 1)] === 'ん' && /^[aiueoy]/.test(r)) out += "'"
    out += r
  }
  return out
}
