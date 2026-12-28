import type { Speaker } from '../ports/index.ts'

export function createWebSpeaker(): Speaker {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
  const japanese = () => synth?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ja'))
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
      synth.speak(utterance)
    },
  }
}
