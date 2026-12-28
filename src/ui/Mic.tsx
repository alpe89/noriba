import { useEffect, useState } from 'react'
import { heardMatches } from '../domain/answer.ts'
import type { Token } from '../domain/types.ts'
import { useApp } from './context.ts'

/** Fa provare la frase a voce. È un aiuto, non un voto: il riconoscimento sbaglia spesso. */
export function Mic({ tokens }: { tokens: Token[] }) {
  const { recognizer } = useApp()
  const [listening, setListening] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => () => recognizer.stop(), [recognizer])
  if (!recognizer.available) return null

  const start = async () => {
    setListening(true)
    setMessage('')
    try {
      const heard = await recognizer.listen()
      setMessage(
        !heard ? 'Non ho sentito nulla, riprova.'
        : heardMatches(tokens, heard) ? `Perfetto, ho capito: ${heard}`
        : `Ho capito: ${heard}`,
      )
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setListening(false)
    }
  }
  return (
    <div className="mic">
      <button type="button" className="secondary listen" onClick={start} disabled={listening}>
        {listening ? 'Ti ascolto…' : 'Dillo al microfono'}
      </button>
      <p role="status">{message}</p>
    </div>
  )
}
