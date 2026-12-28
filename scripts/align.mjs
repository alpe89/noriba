// Divide la lettura di una parola tra i suoi caratteri: 電車 でんしゃ diventa 電 でん, 車 しゃ.
const VOICED = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' }
const PLOSIVE = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' }
const isKanji = (c) => /\p{Script=Han}/u.test(c)
const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

function variants(readings) {
  const out = new Set()
  for (const reading of readings) {
    // Dopo il punto c'è la parte che di norma si scrive in kana: 読 よ.む.
    const stem = reading.split('.')[0]
    for (const first of [stem[0], VOICED[stem[0]], PLOSIVE[stem[0]]]) {
      if (!first) continue
      const v = first + stem.slice(1)
      out.add(v)
      if (v.length > 1 && /[つちくき]$/.test(v)) out.add(v.slice(0, -1) + 'っ')
    }
  }
  return [...out].sort((a, b) => b.length - a.length)
}

/** Restituisce [carattere, kana] per ogni carattere, o undefined se la lettura vale solo per la parola intera. */
export function align(text, kana, readingsOf) {
  const chars = [...text]
  const target = toHiragana(kana)
  const walk = (i, at) => {
    if (i === chars.length) return at === target.length ? [] : undefined
    const c = chars[i]
    const options = isKanji(c) ? variants(readingsOf(c)) : [toHiragana(c)]
    for (const o of options) {
      if (!target.startsWith(o, at)) continue
      const rest = walk(i + 1, at + o.length)
      if (rest) return [[c, kana.slice(at, at + o.length)], ...rest]
    }
    return undefined
  }
  return walk(0, 0)
}
