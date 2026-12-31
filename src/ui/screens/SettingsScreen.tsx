import { useState } from 'react'
import { COURSES } from '../../content/courses.ts'
import { AccountSection } from '../components/AccountSection.tsx'
import { PageHead } from '../components/layout.tsx'
import { AudioButton } from '../components/voice.tsx'
import { useApp, useVoice } from '../context.ts'

const isPreview = import.meta.env.MODE === 'preview'

export function SettingsScreen() {
  const { service, settings, cards, speaker, course, changeCourse, account } = useApp()
  // Le voci arrivano in ritardo: quando ci sono, la schermata si aggiorna.
  const voice = useVoice()
  const [backup, setBackup] = useState('')
  const [message, setMessage] = useState('')

  const run = (job: () => Promise<string>) => () =>
    job().then(setMessage, (e: Error) => setMessage(e.message))

  const exportText = run(async () => {
    const text = await service.exportBackup()
    setBackup(text)
    try {
      await navigator.clipboard.writeText(text)
      return 'Backup copiato negli appunti. Incollalo in un posto sicuro.'
    } catch {
      return 'Il browser ha negato gli appunti: copia il testo dal riquadro.'
    }
  })
  const importText = run(async () => {
    const n = await service.importBackup(backup)
    setBackup('')
    return `Importate ${n} carte. Dove c'era un ripasso più recente è rimasto quello.`
  })
  const download = run(async () => {
    const url = URL.createObjectURL(new Blob([await service.exportBackup()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `noriba-${course.id}-${new Date().toLocaleDateString('sv')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return 'File scaricato.'
  })

  return (
    <div className="settings">
      <PageHead native="設定" title="Opzioni" />
      {account && <AccountSection {...account} />}
      <section>
      <h2>Lingua da studiare</h2>
      <div className="picker" role="group" aria-label="Lingua da studiare">
        {COURSES.map((c) => (
          <button type="button" key={c.id} aria-pressed={c.id === course.id} onClick={() => c.id !== course.id && changeCourse(c.id)}>{c.name}</button>
        ))}
      </div>
      <p className="note">Ogni lingua ha carte, progressi e opzioni sue. Cambiando non si perde niente.</p>
      </section>
      <section>
      <h2>Studio</h2>
      <label className="range-label" htmlFor="nuove">Carte nuove al giorno <span className="count">{settings.newPerDay}</span></label>
      <input
        id="nuove" type="range" min={5} max={40} step={5} value={settings.newPerDay}
        onChange={(e) => service.updateSettings({ newPerDay: Number(e.target.value) })}
      />
      <p className="note">Ogni carta nuova si porta dietro molti ripassi nei giorni dopo. Oltre 20 il carico cresce in fretta.</p>
      {course.script && <><label className="check">
        <input
          type="checkbox" id="lettura" checked={settings.showReading}
          onChange={(e) => service.updateSettings({ showReading: e.target.checked })}
        />
        Mostra la lettura in kana sotto i vocaboli
      </label>
      <label className="check">
        <input
          type="checkbox" id="romaji-frasi" checked={settings.showRomaji}
          onChange={(e) => service.updateSettings({ showRomaji: e.target.checked })}
        />
        Mostra il romaji nelle frasi
      </label></>}
      <label className="check">
        <input
          type="checkbox" id="voce" checked={settings.autoSpeak}
          onChange={(e) => service.updateSettings({ autoSpeak: e.target.checked })}
        />
        Pronuncia la carta quando la giri
      </label>

      </section>
      <section>
      <h2>Voce</h2>
      {voice && speaker.voices().length > 1 && (
        <>
          <label htmlFor="scelta-voce">Voce per il {course.name.toLowerCase()}</label>
          <select id="scelta-voce" value={speaker.voiceName()} onChange={(e) => service.updateSettings({ voice: e.target.value })}>
            {speaker.voices().map((v) => <option key={v} value={v}>{v}{v.startsWith('Google') ? ' (richiede internet)' : ''}</option>)}
          </select>
        </>
      )}
      <div className="tools"><AudioButton text={course.script ? 'こんにちは。これはテストです。' : 'Hello! This is a test.'} label="Prova la voce" /></div>
      <p className="note">
        {speaker.voiceName() ? `Voce in uso: ${speaker.voiceName()}. ` : ''}Se sul tasto compaiono le barre ma non senti nulla, prova
        un’altra voce qui sopra, poi controlla volume e dispositivo di uscita.
      </p>

      </section>
      <section>
      <h2>Backup</h2>
      <p>
        {account?.user
          ? `Una copia di riserva delle tue ${cards.size} carte, da tenere dove vuoi.`
          : `I progressi (${cards.size} carte) stanno solo su questo dispositivo. Per portarli su un altro, esportali qui e importali là.`}
      </p>
      <div className="pair">
        <button type="button" className="secondary" onClick={exportText}>Copia il backup</button>
        {!isPreview && <button type="button" className="secondary" onClick={download}>Scarica il file</button>}
      </div>
      <label htmlFor="backup">Testo del backup da importare</label>
      <textarea id="backup" rows={4} value={backup} onChange={(e) => setBackup(e.target.value)} spellCheck={false} />
      {!isPreview && (
        <>
          <label htmlFor="file">oppure un file</label>
          <input id="file" type="file" accept="application/json,.json" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) setBackup(await file.text())
          }} />
        </>
      )}
      <button type="button" className="primary" onClick={importText} disabled={!backup.trim()}>Importa e unisci</button>
      <p role="status" className="message">{message}</p>

      </section>
      <section>
      <h2>Fonti</h2>
      {course.script ? <p className="note">
        Il JLPT non pubblica liste ufficiali: vocaboli e kanji N5 seguono quelle di Jonathan Waller (tanos.co.uk, CC BY),
        tramite open-anki-jlpt-decks. Letture dei kanji verificate su KANJIDIC dell'EDRDG (CC BY-SA 4.0). Tratti di
        KanjiVG, Ulrich Apel (CC BY-SA 3.0). Traduzioni, spiegazioni, frasi, dialoghi e
        testi sono stati scritti da un'IA e non rivisti da un madrelingua: se qualcosa non ti torna, controllalo.
      </p> : <p className="note">
        Inglese americano. Pronuncia dal CMU Pronouncing Dictionary della Carnegie Mellon University (BSD), convertita in
        alfabeto fonetico. Scelta delle parole per livello, traduzioni, spiegazioni, frasi, dialoghi e testi sono stati scritti da
        un'IA e non rivisti da un madrelingua: il livello è una stima, non una lista ufficiale.
      </p>}
      </section>
    </div>
  )
}
