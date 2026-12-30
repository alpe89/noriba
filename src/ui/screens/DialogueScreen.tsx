import { useEffect, useRef, useState } from 'react'
import { isSentenceCorrect } from '../../domain/answer.ts'
import { Icon } from '../components/Icon.tsx'
import { Native } from '../components/Native.tsx'
import { Focus } from '../components/layout.tsx'
import { ROMAJI_FORM, RomajiForm } from '../components/RomajiForm.tsx'
import { Japanese, plainText, romajiOf } from '../components/text.tsx'
import { MicButton, MicResult, SilenceButton, useMic, useSpeaking } from '../components/voice.tsx'
import { useApp, useVoice } from '../context.ts'
import { useSilence } from '../silence.ts'

const plus = (set: ReadonlySet<number>, i: number) => new Set(set).add(i)

export function DialogueScreen({ id }: { id: string }) {
  const { speaker, service, settings, course } = useApp()
  const dialogue = course.dialogues.find((d) => d.id === id)
  const voice = useVoice()
  const speaking = useSpeaking()
  const [at, setAt] = useState(-1)
  const [revealed, setRevealed] = useState(false)
  const [translated, setTranslated] = useState<ReadonlySet<number>>(new Set())
  const [hinted, setHinted] = useState<ReadonlySet<number>>(new Set())
  const end = useRef<HTMLDivElement>(null)
  const lines = dialogue?.lines ?? []
  const line = lines[at]
  const done = dialogue !== undefined && at >= lines.length
  const [silent] = useSilence()
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<boolean>()
  const mic = useMic(line?.mine ? line.tokens : undefined)

  useEffect(() => {
    const toEnd = () => at >= 0 && end.current?.scrollIntoView({ block: 'end' })
    toEnd()
    // Quando si apre la tastiera la battuta da scrivere deve restare in vista.
    const vv = window.visualViewport
    vv?.addEventListener('resize', toEnd)
    return () => vv?.removeEventListener('resize', toEnd)
  }, [at, revealed, mic.phase, silent])

  const exit = { href: '#parla', label: 'Dialoghi' }
  if (!dialogue)
    return <Focus exit={exit} line="phrases" dock={<a className="primary" href="#parla">Torna ai dialoghi</a>}><h1>Dialogo non trovato</h1></Focus>

  const say = (i: number) => speaker.speak(plainText(lines[i]!.tokens))
  // La voce parte dentro il tocco: i browser mobili bloccano l'audio avviato da solo.
  const advance = () => {
    const next = at + 1
    setAt(next)
    setRevealed(false)
    setTyped('')
    setResult(undefined)
    if (lines[next] && !lines[next].mine) say(next)
    if (next === lines.length && !settings.doneDialogues.includes(id))
      service.updateSettings({ doneDialogues: [...settings.doneDialogues, id] })
  }
  const reveal = () => {
    setRevealed(true)
    say(at)
  }
  const restart = () => {
    setAt(-1)
    setRevealed(false)
    setTranslated(new Set())
    setHinted(new Set())
  }

  const myTurn = line?.mine === true && !revealed
  // Chi non può parlare scrive la battuta in romaji.
  const writes = myTurn && silent
  const check = () => {
    if (!line || !writes || !typed.trim()) return
    setResult(isSentenceCorrect(line.tokens, typed))
    reveal()
  }
  const turn = done ? 'Dialogo completato'
    : at < 0 ? 'Quando sei pronto, comincia'
    : writes ? `Tocca a te: scrivilo in ${course.script ? 'romaji' : 'inglese'}`
    : myTurn ? `Tocca a te: dillo in ${course.name.toLowerCase()}`
    : line?.mine ? (silent ? 'Confronta con la tua risposta' : 'Confronta con quello che hai detto')
    : 'Ascolta l’altra persona'

  return (
    <Focus
      exit={exit} line="phrases"
      progress={{ value: Math.max(0, Math.min(at + (revealed || (line && !line.mine) ? 1 : 0), lines.length)), total: lines.length, label: 'Battute' }}
      dock={
        <>
          <p className="turn" role="status" data-mine={myTurn || undefined}>{turn}</p>
          {done ? (
            <>
              <button type="button" className="secondary" onClick={restart}>Ricomincia</button>
              <a className="primary" href="#parla">Altri dialoghi</a>
            </>
          ) : writes ? (
            <>
              <button type="button" className="secondary" onClick={reveal}>Non lo so</button>
              <button type="submit" form={ROMAJI_FORM} className="primary" aria-disabled={!typed.trim()}>Controlla</button>
            </>
          ) : myTurn ? (
            <>
              <MicButton mic={mic} />
              <button type="button" className="primary" onClick={reveal}>L’ho detto, mostra</button>
            </>
          ) : (
            <button type="button" className="primary" onClick={advance}>{at < 0 ? 'Inizia' : 'Continua'}</button>
          )}
        </>
      }
    >
      <article className="dialogue">
        <header>
          <h1 tabIndex={-1}>{dialogue.title}</h1>
          <p>{dialogue.scene}</p>
        </header>
        {voice === false && <p className="notice">Su questo dispositivo manca una voce per questa lingua: leggi le battute dell’altra persona.</p>}
        <ol className="chat">
          {lines.slice(0, at + 1).map((l, i) => {
            const hidden = l.mine && i === at && !revealed
            const text = plainText(l.tokens)
            return (
              <li key={i} data-mine={l.mine || undefined} data-now={i === at || undefined}>
                <p className="who"><Native>{l.mine ? '自分' : '相手'}</Native> {l.mine ? 'Tu' : 'Altra persona'}</p>
                {l.mine && <p className="cue">{l.it}</p>}
                {!hidden && (
                  <button type="button" className="spoken" data-active={speaking === text || undefined} onClick={() => say(i)} aria-label={`Riascolta: ${text}`}>
                    <Japanese tokens={l.tokens} />
                    <Icon name={speaking === text ? 'playing' : 'speaker'} />
                  </button>
                )}
                {i === at && (writes || result !== undefined) && (
                  <RomajiForm
                    value={typed} onChange={setTyped} onSubmit={check} result={result}
                    label="La tua risposta" placeholder={course.script ? 'in romaji' : 'in inglese'}
                    verdict={result ? 'Giusto' : settings.showRomaji || !course.script ? 'Non proprio, confronta' : <span lang="ja-Latn">{romajiOf(l.tokens)}</span>}
                  />
                )}
                {hidden && (hinted.has(i)
                  ? <p className="hint">Comincia con <b lang={course.id}>{course.script ? l.tokens[0]!.text.replace('、', '') : plainText(l.tokens.slice(0, 2))}</b> <span lang="ja-Latn">{l.tokens[0]!.romaji.replace(',', '')}</span></p>
                  : <button type="button" className="link" onClick={() => setHinted(plus(hinted, i))}>Suggerimento</button>)}
                {!l.mine && (translated.has(i)
                  ? <p className="translation">{l.it}</p>
                  : <button type="button" className="link" onClick={() => setTranslated(plus(translated, i))}>Traduci</button>)}
                {hidden && mic.phase === 'idle' && <SilenceButton />}
                {i === at && l.mine && !silent && <MicResult mic={mic} />}
              </li>
            )
          })}
        </ol>
        <div ref={end} />
      </article>
    </Focus>
  )
}
