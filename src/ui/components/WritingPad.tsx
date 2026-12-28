import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { judgeStroke, strokePoints, type Point, type StrokeVerdict } from '../../domain/writing.ts'
import { Icon } from './Icon.tsx'

const MESSAGES: Record<Exclude<StrokeVerdict, 'ok'>, string> = {
  reversed: 'Forma giusta, verso opposto',
  order: 'Questo tratto viene dopo',
  shape: 'Non corrisponde, riprova',
}
/** Dopo tanti errori sullo stesso tratto il modello compare da solo. */
const MISSES = 3

interface PadProps {
  char: string
  paths: string[]
  /** Mostra il carattere in trasparenza, da ricalcare. */
  ghost: boolean
  /** `clean` è vero se ogni tratto è stato scritto senza vedere il modello. */
  onDone: (clean: boolean) => void
}

/** Il foglio: un tratto alla volta, confrontato con il modello. I tratti giusti si raddrizzano. */
export function WritingPad({ char, paths, ghost, onDone }: PadProps) {
  const strokes = useMemo(() => paths.map(strokePoints), [paths])
  const svg = useRef<SVGSVGElement>(null)
  const drawing = useRef<Point[] | undefined>(undefined)
  const [ink, setInk] = useState<Point[]>([])
  const [at, setAt] = useState(0)
  const [misses, setMisses] = useState(0)
  const [hint, setHint] = useState(false)
  const [helped, setHelped] = useState(false)
  const [message, setMessage] = useState<string>()
  const done = at >= paths.length

  const advance = (clean: boolean) => {
    setAt(at + 1)
    setMisses(0)
    setHint(false)
    setMessage(undefined)
    if (at + 1 === paths.length) onDone(clean)
  }
  const showHint = () => {
    setHint(true)
    setHelped(true)
  }
  const point = (e: PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect()
    return [((e.clientX - box.left) * 109) / box.width, ((e.clientY - box.top) * 109) / box.height]
  }
  const start = (e: PointerEvent<SVGSVGElement>) => {
    if (done || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = [point(e)]
    setInk(drawing.current)
  }
  const move = (e: PointerEvent) => {
    if (!drawing.current || !e.isPrimary) return
    drawing.current = [...drawing.current, point(e)]
    setInk(drawing.current)
  }
  const end = (e: PointerEvent) => {
    const drawn = drawing.current
    if (!drawn || !e.isPrimary) return
    drawing.current = undefined
    setInk([])
    const verdict = judgeStroke(drawn, strokes, at)
    if (verdict === 'ok') return advance(!helped)
    setMessage(MESSAGES[verdict])
    setMisses(misses + 1)
    if (misses + 1 >= MISSES) showHint()
  }
  const cancel = () => {
    drawing.current = undefined
    setInk([])
  }

  return (
    <div className="pad">
      <p className="pad-status" role="status" data-miss={message !== undefined || undefined}>
        {done
          ? <><Icon name="check" />Completo</>
          : <>{message ?? (ghost ? 'Ricalca' : 'Scrivi a memoria')}<span className="count">{at + 1}<span>/{paths.length}</span></span></>}
      </p>
      <svg
        ref={svg} viewBox="0 0 109 109" role="img" data-done={done || undefined}
        aria-label={done || ghost ? `Foglio, ${char}` : 'Foglio per scrivere il carattere'}
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel}
      >
        <path className="guide" d="M54.5 4V105M4 54.5H105" />
        {ghost && paths.map((d, i) => <path key={`g${i}`} className="ghost" d={d} />)}
        {hint && !done && <path className="model" d={paths[at]} pathLength={1} />}
        {ghost && !done && !hint && <circle className="origin" cx={strokes[at]![0]![0]} cy={strokes[at]![0]![1]} r="4" />}
        {paths.slice(0, at).map((d, i) => <path key={i} className="written" d={d} />)}
        {ink.length > 0 && <polyline className="written" points={ink.map((p) => p.join()).join(' ')} />}
      </svg>
      {/* Il secondo tocco scrive il tratto: così l'esercizio si completa anche senza disegnare. */}
      <button type="button" className="tool" disabled={done} onClick={hint ? () => advance(false) : showHint}>
        <Icon name="strokes" />{hint ? 'Scrivilo per me' : 'Mostra il tratto'}
      </button>
    </div>
  )
}
