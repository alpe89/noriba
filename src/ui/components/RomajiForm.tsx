import type { ReactNode, Ref } from 'react'
import { Verdict } from './Builder.tsx'

export const ROMAJI_FORM = 'risposta'

interface RomajiFormProps {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  /** Assente finché non si controlla la risposta. */
  result?: boolean | undefined
  verdict?: ReactNode
  ref?: Ref<HTMLInputElement>
}

/** Risposta scritta, in romaji o in inglese. Il pulsante di invio sta fuori, nei comandi fissi. */
export function RomajiForm({ label, placeholder, value, onChange, onSubmit, result, verdict, ref }: RomajiFormProps) {
  return (
    <form id={ROMAJI_FORM} onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
      <label htmlFor="romaji">{label}</label>
      <input
        id="romaji" ref={ref} value={value} readOnly={result !== undefined} autoFocus
        onChange={(e) => onChange(e.target.value)}
        data-result={result === undefined ? undefined : result ? 'ok' : 'no'} data-long={value.length > 18 || undefined}
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
        placeholder={placeholder}
      />
      <Verdict ok={result}>{verdict}</Verdict>
    </form>
  )
}
