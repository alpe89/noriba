import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWebSpeaker, pickJapaneseVoice } from '../src/adapters/web-speaker.ts'

type Mode = 'ok' | 'silent-end' | 'stuck' | 'not-allowed'
class Utterance {
  text: string
  onstart?: () => void
  onend?: () => void
  onerror?: (e: { error: string }) => void
  constructor(text: string) { this.text = text }
}
function fakeSynth(...modes: Mode[]) {
  const spoken: Utterance[] = []
  return {
    spoken, speaking: false, pending: false, cancel: vi.fn(), resume: vi.fn(),
    getVoices: () => [{ name: 'Kyoko', lang: 'ja-JP' }],
    speak(u: Utterance) {
      const mode = modes[spoken.push(u) - 1] ?? 'ok'
      if (mode === 'ok') u.onstart?.()
      if (mode === 'silent-end') u.onend?.()
      if (mode === 'not-allowed') u.onerror?.({ error: 'not-allowed' })
    },
  }
}
const speakerOf = (synth: ReturnType<typeof fakeSynth>) => createWebSpeaker(() => null, synth as unknown as SpeechSynthesis)

describe('voce del browser', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('non annulla nulla se la voce è ferma, e segue inizio e fine', () => {
    const synth = fakeSynth('ok')
    const speaker = speakerOf(synth)
    speaker.speak('か')
    expect(synth.cancel).not.toHaveBeenCalled()
    expect(speaker.current().playing).toBe('か')
    synth.spoken[0]!.onend!()
    expect(speaker.current()).toEqual({ playing: undefined, failed: false })
  })
  it('riprova una volta se la frase finisce senza essere iniziata', () => {
    const synth = fakeSynth('silent-end', 'ok')
    const speaker = speakerOf(synth)
    speaker.speak('か')
    vi.advanceTimersByTime(200)
    expect(speaker.current()).toEqual({ playing: 'か', failed: false })
  })
  it('avvisa se anche il secondo tentativo resta muto', () => {
    const synth = fakeSynth('stuck', 'stuck')
    const speaker = speakerOf(synth)
    speaker.speak('か')
    vi.advanceTimersByTime(9000)
    expect(synth.spoken).toHaveLength(2)
    expect(speaker.current().failed).toBe(true)
    speaker.dismiss()
    expect(speaker.current().failed).toBe(false)
  })
  it('rispetta la voce scelta e ripiega se non c’è più', () => {
    const voices = ['Eddy', 'Kyoko', 'Google 日本語'].map((name) => ({ name, lang: 'ja-JP' }))
    expect(pickJapaneseVoice(voices, 'Google 日本語')!.name).toBe('Google 日本語')
    expect(pickJapaneseVoice(voices, 'Otoya')!.name).toBe('Kyoko')
  })
  it('non chiama guasto il blocco dell’audio automatico', () => {
    const speaker = speakerOf(fakeSynth('not-allowed'))
    speaker.speak('か')
    vi.advanceTimersByTime(9000)
    expect(speaker.current().failed).toBe(false)
  })
})
