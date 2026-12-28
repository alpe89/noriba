import type { Speaker } from '../ports/index.ts'

// Voci caricaturali di macOS e iOS: parlano giapponese, ma non sono un buon modello di pronuncia.
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/
const NATURAL = /premium|enhanced|natural|siri/i
const KNOWN = /Kyoko|O-?Ren|Hattori|Otoya|Nanami|Keita|Google/i

const score = (name: string) => (NOVELTY.test(name) ? -1 : NATURAL.test(name) ? 2 : KNOWN.test(name) ? 1 : 0)

export function pickJapaneseVoice<T extends { name: string; lang: string }>(voices: T[]): T | undefined {
  return voices
    .filter((v) => v.lang.replace('_', '-').startsWith('ja'))
    .sort((a, b) => score(b.name) - score(a.name))[0]
}

export function createWebSpeaker(): Speaker {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
  const listeners = new Set<() => void>()
  let playing: string | undefined
  let latest: SpeechSynthesisUtterance | undefined
  const setPlaying = (text: string | undefined) => {
    playing = text
    listeners.forEach((l) => l())
  }
  const japanese = () => pickJapaneseVoice(synth?.getVoices() ?? [])
  return {
    async available() {
      if (!synth) return false
      if (japanese()) return true
      // Chrome carica le voci in ritardo.
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 1500)
        synth.addEventListener?.('voiceschanged', () => (clearTimeout(timer), resolve()), { once: true })
      })
      return Boolean(japanese())
    },
    speak(text) {
      const voice = japanese()
      if (!synth || !voice) return
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'ja-JP'
      utterance.voice = voice
      utterance.rate = 0.85
      // `cancel` fa scattare gli eventi della voce precedente: conta solo l'ultima richiesta.
      const finish = () => {
        if (latest === utterance) setPlaying(undefined)
      }
      latest = utterance
      utterance.onstart = () => {
        if (latest === utterance) setPlaying(text)
      }
      utterance.onend = finish
      utterance.onerror = finish
      synth.speak(utterance)
    },
    current: () => playing,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
