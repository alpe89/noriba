import glossaryData from './generated/glossary.json'

/** Tracciati dei tratti, uno per carattere. Le combinazioni come きゃ si scrivono con ゃ in piccolo. */
let strokes: Promise<Record<string, string[]>> | undefined
/** I tratti pesano quanto un quinto dell'app e servono solo per disegnare: si caricano a parte. */
export const loadStrokes = () => (strokes ??= import('./generated/strokes.json').then((m) => m.default as Record<string, string[]>))

const glossary = new Map(glossaryData.map((k) => [k.char, k]))
/** Significato e letture di un kanji, anche fuori dalla lista N5 se compare nei testi. */
export const kanjiInfo = (char: string) => glossary.get(char)
