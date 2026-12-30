import { useEffect, useState, useSyncExternalStore } from 'react'
import { heardMatches } from '../../domain/answer.ts'
import type { Token } from '../../domain/types.ts'
import { useApp, useVoice } from '../context.ts'
import { useSilence } from '../silence.ts'
import { Icon } from './Icon.tsx'

export function useSpeaking() {
  const { speaker } = useApp()
  return useSyncExternalStore(speaker.subscribe, speaker.current).playing
}

/** Avvisa quando il browser non pronuncia nulla: senza, il tasto sembra rotto. */
export function VoiceNotice() {
  const { speaker } = useApp()
  const { failed } = useSyncExternalStore(speaker.subscribe, speaker.current)
  return (
    <div className="voice-notice" role="status">
      {failed && (
        <p>
          <span>Il browser non ha fatto partire la voce. Chiudilo del tutto e riaprilo, poi riprova.</span>
          <button type="button" className="bar-action" onClick={speaker.dismiss}><Icon name="close" />Chiudi</button>
        </p>
      )}
    </div>
  )
}

export function AudioButton({ text, label = 'Ascolta' }: { text: string; label?: string }) {
  const { speaker } = useApp()
  const voice = useVoice()
  const playing = useSpeaking() === text
  return (
    <button type="button" className="tool" data-active={playing || undefined} disabled={voice === false} onClick={() => speaker.speak(text)}>
      <Icon name={playing ? 'playing' : 'speaker'} />
      {voice === false ? 'Voce assente' : label}
    </button>
  )
}

type MicPhase = 'idle' | 'listening' | 'verifying'

/** Prova a voce. È un aiuto, non un voto: il riconoscimento sbaglia spesso. */
export function useMic(tokens: Token[] | undefined) {
  const { recognizer } = useApp()
  const [phase, setPhase] = useState<MicPhase>('idle')
  const [result, setResult] = useState<{ text: string; heard?: string; ok?: boolean }>()
  useEffect(() => {
    setResult(undefined)
    return () => recognizer.stop()
  }, [recognizer, tokens])

  const start = async () => {
    if (!tokens) return
    setPhase('listening')
    setResult(undefined)
    try {
      const heard = await recognizer.listen(() => setPhase('verifying'))
      if (!heard) setResult({ text: 'Non ho sentito nulla, riprova.' })
      else if (heardMatches(tokens, heard)) setResult({ text: 'Corrisponde:', heard, ok: true })
      else setResult({ text: 'Ho capito:', heard })
    } catch (e) {
      setResult({ text: (e as Error).message })
    } finally {
      setPhase('idle')
    }
  }
  return { available: recognizer.available, phase, result, start, stop: () => recognizer.stop() }
}

type Mic = ReturnType<typeof useMic>

export function MicButton({ mic }: { mic: Mic }) {
  if (!mic.available) return null
  const label = { idle: 'Microfono', listening: 'Parla ora', verifying: 'Verifico' }[mic.phase]
  return (
    <button
      type="button" className="tool" data-recording={mic.phase === 'listening' || undefined}
      data-active={mic.phase !== 'idle' || undefined} disabled={mic.phase === 'verifying'}
      onClick={mic.phase === 'listening' ? mic.stop : mic.start}
    >
      <Icon name="mic" />
      {label}
    </button>
  )
}

export function MicResult({ mic }: { mic: Mic }) {
  const { course } = useApp()
  return (
    <p className="mic-result" role="status">
      {mic.phase === 'listening' && 'Registrazione in corso. Tocca di nuovo per fermare.'}
      {mic.phase === 'verifying' && 'Confronto con la frase…'}
      {mic.phase === 'idle' && mic.result && (
        <>
          {mic.result.ok && <Icon name="check" />}
          {mic.result.text} {mic.result.heard && <span lang={course.id}>{mic.result.heard}</span>}
        </>
      )}
    </p>
  )
}

/** Passa agli esercizi silenziosi, o torna a quelli a voce. */
export function SilenceButton() {
  const [silent, setSilent] = useSilence()
  return (
    <button type="button" className="link" onClick={() => setSilent(!silent)}>
      {silent ? 'Ora posso parlare' : 'Non posso parlare ora'}
    </button>
  )
}
