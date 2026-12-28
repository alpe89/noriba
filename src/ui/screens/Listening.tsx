import { useMemo, useState } from 'react'
import { allVocab } from '../../content/ja/index.ts'
import { listeningOptions } from '../../domain/answer.ts'
import type { VocabItem } from '../../domain/types.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/layout.tsx'
import { useSpeaking } from '../components/voice.tsx'
import { useApp, useJapaneseVoice } from '../context.ts'

const speakable = allVocab.filter((v) => !v.word.includes('～'))
const pick = (pool: VocabItem[], not?: VocabItem) => {
  const others = pool.filter((v) => v !== not)
  return others[Math.floor(Math.random() * others.length)]!
}

export function Listening() {
  const { cards, speaker } = useApp()
  const voice = useJapaneseVoice()
  const playing = useSpeaking() !== undefined
  const seen = useMemo(() => speakable.filter((v) => cards.has(v.id)), [cards])
  // Con poche parole viste si pesca dalle prime 40 del percorso.
  const pool = seen.length >= 8 ? seen : speakable.slice(0, 40)
  const [target, setTarget] = useState(() => pick(pool))
  const options = useMemo(() => listeningOptions(target, pool), [target])
  const [chosen, setChosen] = useState<VocabItem>()
  const [score, setScore] = useState({ right: 0, total: 0 })
  const say = (v: VocabItem) => speaker.speak(v.reading.split('・')[0]!)

  const choose = (v: VocabItem) => {
    if (chosen) return
    setChosen(v)
    setScore((s) => ({ right: s.right + (v === target ? 1 : 0), total: s.total + 1 }))
  }
  const next = () => {
    const t = pick(pool, target)
    setTarget(t)
    setChosen(undefined)
    say(t)
  }

  return (
    <div className="listening">
      <a className="bar-action" href="#parla"><Icon name="back" />Parla</a>
      <PageHead native="聴解" title="Ascolto">
        Senti una parola, scegli il significato. All’esame l’ascolto ha una soglia minima sua: 19 punti su 60.
      </PageHead>
      {voice === false ? (
        <p className="notice">
          Questo dispositivo non ha una voce giapponese. Installala dalle impostazioni di sistema,
          alla voce sintesi vocale, poi riapri la pagina.
        </p>
      ) : (
        <>
          <button type="button" className="play" data-active={playing || undefined} onClick={() => say(target)}>
            <Icon name={playing ? 'playing' : 'speaker'} />
            {score.total || chosen ? 'Riascolta' : 'Ascolta'}
          </button>
          <div className="options">
            {options.map((o) => (
              <button
                type="button" key={o.id} onClick={() => choose(o)} disabled={Boolean(chosen)}
                data-result={chosen && (o === target ? 'ok' : o === chosen ? 'no' : undefined)}
              >
                {o.it}
                {chosen && (o === target ? <Icon name="check" /> : o === chosen && <Icon name="close" />)}
              </button>
            ))}
          </div>
          <div className="reveal" role="status">
            {chosen && (
              <>
                <p><b lang="ja">{target.word}</b> <span lang="ja">{target.reading !== target.word && target.reading}</span></p>
                <button type="button" className="primary" onClick={next}>Prossima</button>
              </>
            )}
          </div>
          {score.total > 0 && <p className="note">Giuste <span className="count">{score.right}<span>/{score.total}</span></span></p>}
          <p className="note">
            {seen.length >= 8
              ? `Peschi dalle ${seen.length} parole che hai già visto.`
              : 'Finché non hai visto almeno 8 parole, peschi dalle prime 40 del percorso.'}
          </p>
        </>
      )}
    </div>
  )
}
