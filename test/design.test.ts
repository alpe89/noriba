import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = ['tokens', 'newyork'].map((f) => readFileSync(`src/ui/styles/${f}.css`, 'utf8')).join('')
const token = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1]!
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('sistema grafico', () => {
  const lines = ['hiragana', 'katakana', 'vocab', 'kanji', 'phrases']
  it.each(['text', 'text-2', 'ok', 'error', ...lines])('%s è leggibile come testo su sfondo e superficie', (c) => {
    expect(contrast(c, 'bg')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c, 'surface')).toBeGreaterThanOrEqual(4.5)
  })
  it.each([...lines, 'text', 'error'])('l’inchiostro si legge su %s', (c) => {
    expect(contrast('ink', c)).toBeGreaterThanOrEqual(4.5)
  })
  describe('metropolitana di New York', () => {
    const levels = ['ny-red', 'ny-green', 'ny-blue', 'ny-purple', 'ny-orange']
    it.each(levels)('la lettera bianca si legge sul disco %s', (c) => {
      expect(contrast(c, 'ny-white')).toBeGreaterThanOrEqual(4.5)
    })
    it.each([...levels, 'ny-yellow'])('%s si distingue dal nero dei cartelli', (c) => {
      expect(contrast(c, 'ny-black')).toBeGreaterThanOrEqual(3)
    })
    it('la lettera nera si legge sul disco giallo', () => {
      expect(contrast('ny-black', 'ny-yellow')).toBeGreaterThanOrEqual(4.5)
    })
  })
  it('i bordi dei comandi superano 3:1', () => {
    expect(contrast('control', 'bg')).toBeGreaterThanOrEqual(3)
    expect(contrast('control', 'surface')).toBeGreaterThanOrEqual(3)
  })
  it('i font ridotti contengono ogni carattere giapponese usato', () => {
    const charset = new Set(readFileSync('src/fonts/charset.txt', 'utf8'))
    const text = ['src/content', 'src/ui'].flatMap((dir) =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && /\.(tsx?|json)$/.test(f.name))
        .map((f) => readFileSync(`${f.parentPath}/${f.name}`, 'utf8')),
    ).join('')
    const missing = [...new Set(text)].filter((c) => c.codePointAt(0)! >= 0x2e80 && !charset.has(c))
    expect(missing, 'esegui npm run fonts').toEqual([])
  })
})
