import { useSyncExternalStore } from 'react'

// Vale finché l'app resta aperta: è una situazione del momento, non una preferenza da salvare.
let silent = false
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const setSilent = (value: boolean) => {
  silent = value
  listeners.forEach((l) => l())
}

/** Vero quando non si può parlare: gli esercizi a voce diventano da comporre. */
export const useSilence = () => [useSyncExternalStore(subscribe, () => silent), setSilent] as const
