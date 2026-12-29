import type { Speaker, SpeakerState } from '../ports/index.ts'

// Voci caricaturali di macOS e iOS: parlano giapponese, ma non sono un buon modello di pronuncia.
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/
const NATURAL = /premium|enhanced|natural|siri/i
const KNOWN = /Kyoko|O-?Ren|Hattori|Otoya|Nanami|Keita|Google/i

const score = (name: string) => (NOVELTY.test(name) ? -1 : NATURAL.test(name) ? 2 : KNOWN.test(name) ? 1 : 0)

const japaneseVoices = <T extends { name: string; lang: string }>(voices: T[]): T[] =>
  voices.filter((v) => v.lang.replace('_', '-').startsWith('ja')).sort((a, b) => score(b.name) - score(a.name))

/** La voce scelta dall'utente se c'è ancora, altrimenti la migliore. */
export function pickJapaneseVoice<T extends { name: string; lang: string }>(voices: T[], preferred?: string | null): T | undefined {
  const all = japaneseVoices(voices)
  return all.find((v) => v.name === preferred) ?? all[0]
}

/** Oltre questo tempo senza un inizio la voce è bloccata, non lenta. */
const START_TIMEOUT = 4000

export function createWebSpeaker(
  preferred: () => string | null = () => null,
  synth = typeof window === 'undefined' ? undefined : window.speechSynthesis,
): Speaker {
  const listeners = new Set<() => void>()
  let state: SpeakerState = { playing: undefined, failed: false }
  let latest: SpeechSynthesisUtterance | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const set = (next: Partial<SpeakerState>) => {
    state = { ...state, ...next }
    listeners.forEach((l) => l())
  }
  const japanese = () => pickJapaneseVoice(synth?.getVoices() ?? [], preferred())

  const start = (text: string, voice: SpeechSynthesisVoice, retry: boolean) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ja-JP'
    utterance.voice = voice
    utterance.rate = 0.85
    latest = utterance
    clearTimeout(timer)
    // `cancel` fa scattare gli eventi della voce precedente: conta solo l'ultima richiesta.
    const ifLatest = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => {
      if (latest === utterance) fn(...args)
    }
    let started = false
    const fail = ifLatest(() => {
      latest = undefined
      clearTimeout(timer)
      synth!.cancel()
      // Il motore vocale a volte resta incastrato: dopo averlo azzerato, un secondo tentativo di solito parte.
      if (retry) timer = setTimeout(() => start(text, voice, false), 150)
      else set({ playing: undefined, failed: true })
    })
    utterance.onstart = ifLatest(() => {
      started = true
      clearTimeout(timer)
      set({ playing: text, failed: false })
    })
    // Alcuni browser dichiarano finita una frase che non hanno mai pronunciato.
    utterance.onend = ifLatest(() => {
      // Prima del primo tocco i browser negano l'audio automatico: non è un guasto.
      if (started || navigator.userActivation?.hasBeenActive === false) {
        clearTimeout(timer)
        set({ playing: undefined })
      } else fail()
    })
    utterance.onerror = ifLatest((e: SpeechSynthesisErrorEvent) => {
      if (e.error === 'not-allowed' || e.error === 'canceled' || e.error === 'interrupted') {
        clearTimeout(timer)
        set({ playing: undefined })
      } else fail()
    })
    timer = setTimeout(fail, START_TIMEOUT)
    synth!.speak(utterance)
    if (synth!.paused) synth!.resume()
  }

  return {
    async available() {
      if (!synth) return false
      if (japanese()) return true
      // Chrome carica le voci in ritardo.
      await new Promise<void>((resolve) => {
        const wait = setTimeout(resolve, 1500)
        synth.addEventListener?.('voiceschanged', () => (clearTimeout(wait), resolve()), { once: true })
      })
      return Boolean(japanese())
    },
    speak(text) {
      const voice = japanese()
      if (!synth || !voice) return
      // Safari può perdere una frase chiesta subito dopo `cancel`: si interrompe solo se serve.
      latest = undefined
      if (synth.speaking || synth.pending) synth.cancel()
      start(text, voice, true)
    },
    voiceName: () => japanese()?.name,
    voices: () => {
      const names = japaneseVoices(synth?.getVoices() ?? []).map((v) => v.name)
      const good = names.filter((n) => !NOVELTY.test(n))
      return good.length ? good : names
    },
    dismiss: () => set({ failed: false }),
    current: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
