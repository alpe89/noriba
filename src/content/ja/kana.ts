// Righe del gojūon in ordine di studio: base, suoni sonori, combinazioni.
const TABLE: [string, string][] = [
  ['あいうえお', 'a i u e o'],
  ['かきくけこ', 'ka ki ku ke ko'],
  ['さしすせそ', 'sa shi su se so'],
  ['たちつてと', 'ta chi tsu te to'],
  ['なにぬねの', 'na ni nu ne no'],
  ['はひふへほ', 'ha hi fu he ho'],
  ['まみむめも', 'ma mi mu me mo'],
  ['やゆよ', 'ya yu yo'],
  ['らりるれろ', 'ra ri ru re ro'],
  ['わをん', 'wa wo n'],
  ['がぎぐげご', 'ga gi gu ge go'],
  ['ざじずぜぞ', 'za ji zu ze zo'],
  ['だぢづでど', 'da ji zu de do'],
  ['ばびぶべぼ', 'ba bi bu be bo'],
  ['ぱぴぷぺぽ', 'pa pi pu pe po'],
  ['きゃ きゅ きょ', 'kya kyu kyo'],
  ['しゃ しゅ しょ', 'sha shu sho'],
  ['ちゃ ちゅ ちょ', 'cha chu cho'],
  ['にゃ にゅ にょ', 'nya nyu nyo'],
  ['ひゃ ひゅ ひょ', 'hya hyu hyo'],
  ['みゃ みゅ みょ', 'mya myu myo'],
  ['りゃ りゅ りょ', 'rya ryu ryo'],
  ['ぎゃ ぎゅ ぎょ', 'gya gyu gyo'],
  ['じゃ じゅ じょ', 'ja ju jo'],
  ['びゃ びゅ びょ', 'bya byu byo'],
  ['ぴゃ ぴゅ ぴょ', 'pya pyu pyo'],
]

// Grafie alternative accettate (Kunrei, Nihon-shiki e digitazione IME).
const ALTERNATIVES: Record<string, string[]> = {
  し: ['si'], ち: ['ti'], つ: ['tu'], ふ: ['hu'], を: ['o'], ん: ['nn'],
  じ: ['zi'], ぢ: ['di', 'zi'], づ: ['du', 'dzu'],
  しゃ: ['sya'], しゅ: ['syu'], しょ: ['syo'],
  ちゃ: ['tya'], ちゅ: ['tyu'], ちょ: ['tyo'],
  じゃ: ['jya', 'zya'], じゅ: ['jyu', 'zyu'], じょ: ['jyo', 'zyo'],
}

export const toKatakana = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

const rowChars = (kana: string) => (kana.includes(' ') ? kana.split(' ') : [...kana])

/** Le righe come nella tabella tradizionale, con la romanizzazione del primo suono. */
export const kanaRows = TABLE.map(([kana, romaji]) => ({ chars: rowChars(kana), first: romaji.split(' ')[0]! }))

const base = TABLE.flatMap(([kana, romaji]) => {
  const chars = rowChars(kana)
  return romaji.split(' ').map((r, i) => {
    const char = chars[i]!
    return { char, romaji: r, accepted: [r, ...(ALTERNATIVES[char] ?? [])] }
  })
})

export const hiragana = base
export const katakana = base.map((k) => ({ ...k, char: toKatakana(k.char) }))
export const hiraganaChars = hiragana.map((k) => k.char)
export const katakanaChars = katakana.map((k) => k.char)
