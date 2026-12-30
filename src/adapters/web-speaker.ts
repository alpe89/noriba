import type { CourseId } from '../domain/course.ts'
import type { Speaker, SpeakerState } from '../ports/index.ts'

// Voci caricaturali di macOS e iOS: parlano la lingua, ma non sono un buon modello di pronuncia.
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Fred|Good News|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/
const NATURAL = /premium|enhanced|natural|siri/i
const KNOWN = /Kyoko|O-?Ren|Hattori|Otoya|Nanami|Keita|Google|Samantha|Ava|Allison|Daniel|Aria|Jenny|Guy/i

/** Lingua predefinita e velocità: in giapponese un po' più piano, chi studia parte da zero. */
const SPEECH: Record<CourseId, { lang: string; rate: number }> = {
  ja: { lang: 'ja-JP', rate: 0.85 },
  en: { lang: 'en-US', rate: 0.95 },
}

type Voice = { name: string; lang: string }
const langOf = (v: Voice) => v.lang.replace('_', '-')
const score = (v: Voice, lang: string) =>
  (NOVELTY.test(v.name) ? -10 : NATURAL.test(v.name) ? 4 : KNOWN.test(v.name) ? 2 : 0) + (langOf(v) === lang ? 3 : 0)

const voicesFor = <T extends Voice>(course: CourseId, voices: T[]): T[] =>
  voices.filter((v) => langOf(v).startsWith(course))
    .sort((a, b) => score(b, SPEECH[course].lang) - score(a, SPEECH[course].lang))

/** La voce scelta dall'utente se c'è ancora, altrimenti la migliore. */
export function pickVoice<T extends Voice>(course: CourseId, voices: T[], preferred?: string | null): T | undefined {
  const all = voicesFor(course, voices)
  return all.find((v) => v.name === preferred) ?? all[0]
}

/** Oltre questo tempo senza un inizio la voce è bloccata, non lenta. */
const START_TIMEOUT = 4000

export function createWebSpeaker(
  course: CourseId,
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
  const best = () => pickVoice(course, synth?.getVoices() ?? [], preferred())

  const start = (text: string, voice: SpeechSynthesisVoice, retry: boolean) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = langOf(voice)
    utterance.voice = voice
    utterance.rate = SPEECH[course].rate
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
      if (best()) return true
      // Chrome carica le voci in ritardo.
      await new Promise<void>((resolve) => {
        const wait = setTimeout(resolve, 1500)
        synth.addEventListener?.('voiceschanged', () => (clearTimeout(wait), resolve()), { once: true })
      })
      return Boolean(best())
    },
    speak(text) {
      const voice = best()
      if (!synth || !voice) return
      // Safari può perdere una frase chiesta subito dopo `cancel`: si interrompe solo se serve.
      latest = undefined
      if (synth.speaking || synth.pending) synth.cancel()
      start(text, voice, true)
    },
    voiceName: () => best()?.name,
    voices: () => {
      const names = voicesFor(course, synth?.getVoices() ?? []).map((v) => v.name)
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
