// Riduce i font giapponesi ai soli caratteri usati dai contenuti e dall'interfaccia.
// Uso: node scripts/build-fonts.mjs (dopo `npm run content`, se cambiano i testi)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import subsetFont from 'subset-font'

const read = (dir, ext) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && ext.test(f.name))
  .map((f) => readFileSync(`${f.parentPath}/${f.name}`, 'utf8')).join('')

const text = read('src/content', /\.(json|ts)$/) + read('src/ui', /\.tsx?$/)
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('')
const chars = [...new Set(text + range(0x3041, 0x3096) + range(0x30a1, 0x30fc) + '。、・「」～ー（）？！')]
  .filter((c) => c.codePointAt(0) >= 0x2e80).sort().join('')

mkdirSync('src/fonts', { recursive: true })
const fonts = [
  ['zen-kaku-gothic-new', 900, 'zen-900'],
  ['noto-sans-jp', 400, 'noto-400'],
  ['noto-sans-jp', 500, 'noto-500'],
]
for (const [pkg, weight, out] of fonts) {
  const file = readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-japanese-${weight}-normal.woff2`)
  const subset = await subsetFont(file, chars, { targetFormat: 'woff2' })
  writeFileSync(`src/fonts/${out}.woff2`, subset)
  console.log(out, Math.round(subset.length / 1024), 'KB')
}
// Le vocali lunghe del romaji (ō, ū) stanno in un file a parte di Inter: ne serve una manciata.
const macrons = await subsetFont(
  readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'),
  'āēīōūĀĒĪŌŪ', { targetFormat: 'woff2' },
)
writeFileSync('src/fonts/inter-macrons.woff2', macrons)
// Il test controlla che nessun carattere dei contenuti resti fuori.
writeFileSync('src/fonts/charset.txt', chars)
console.log(chars.length, 'caratteri')
