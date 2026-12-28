import { useEffect, useRef, useState } from 'react'
import { dialogues } from '../content/ja/index.ts'
import { useApp, useJapaneseVoice } from './context.ts'
import { Japanese, plainText } from './Japanese.tsx'
import { Mic } from './Mic.tsx'

export function Speak() {
  return (
    <div className="wrap page">
      <h1>Parla</h1>
      <p className="lead">Scegli una situazione. L'altra persona parla, tu rispondi ad alta voce, poi controlli.</p>
      <ul className="rows">
        {dialogues.map((d) => (
          <li key={d.id}>
            <a href={`#dialogo-${d.id}`}><b>{d.title}</b><span>{d.scene}</span></a>
          </li>
        ))}
        <li>
          <a href="#ascolto"><b>Ascolto</b><span>Senti una parola e scegli il significato.</span></a>
        </li>
      </ul>
    </div>
  )
}

export function DialogueScreen({ id }: { id: string }) {
  const dialogue = dialogues.find((d) => d.id === id)
  const { speaker } = useApp()
  const voice = useJapaneseVoice()
  const [at, setAt] = useState(-1)
  const [revealed, setRevealed] = useState(false)
  const [translated, setTranslated] = useState<ReadonlySet<number>>(new Set())
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (at >= 0) end.current?.scrollIntoView({ block: 'end' })
  }, [at, revealed])

  if (!dialogue) return <div className="wrap page"><h1>Dialogo non trovato</h1><a href="#parla">Torna ai dialoghi</a></div>
  const { lines } = dialogue
  const line = lines[at]
  const done = at >= lines.length
  const say = (i: number) => speaker.speak(plainText(lines[i]!.tokens))

  // La voce parte dentro il tocco: i browser mobili bloccano l'audio avviato da solo.
  const advance = () => {
    const next = at + 1
    setAt(next)
    setRevealed(false)
    if (lines[next] && !lines[next].mine) say(next)
  }
  const reveal = () => {
    setRevealed(true)
    say(at)
  }
  const restart = () => {
    setAt(-1)
    setRevealed(false)
    setTranslated(new Set())
  }

  return (
    <div className="wrap page">
      <a className="link" href="#parla">Tutti i dialoghi</a>
      <h1>{dialogue.title}</h1>
      <p className="lead">{dialogue.scene}</p>
      {voice === false && <p className="warn">Manca una voce giapponese su questo dispositivo: leggi le battute dell'altra persona.</p>}
      <ol className="chat">
        {lines.slice(0, at + 1).map((l, i) => {
          const hidden = l.mine && i === at && !revealed
          return (
            <li key={i} data-mine={l.mine || undefined}>
              {l.mine && <p>{l.it}</p>}
              {hidden ? <p className="cue">Come lo dici?</p> : (
                <button type="button" className="line-text" onClick={() => say(i)} aria-label={`Riascolta: ${plainText(l.tokens)}`}>
                  <Japanese tokens={l.tokens} />
                </button>
              )}
              {!l.mine && (translated.has(i)
                ? <p>{l.it}</p>
                : <button type="button" className="link" onClick={() => setTranslated(new Set(translated).add(i))}>Traduci</button>)}
            </li>
          )
        })}
      </ol>
      <div className="dialogue-actions" ref={end}>
        {line?.mine && <Mic key={at} tokens={line.tokens} />}
        {done ? (
          <>
            <p className="ask">Dialogo finito.</p>
            <button type="button" className="primary" onClick={restart}>Ricomincia</button>
          </>
        ) : line?.mine && !revealed ? (
          <button type="button" className="primary" onClick={reveal}>L'ho detto, mostra</button>
        ) : (
          <button type="button" className="primary" onClick={advance}>{at < 0 ? 'Inizia' : 'Continua'}</button>
        )}
      </div>
    </div>
  )
}
