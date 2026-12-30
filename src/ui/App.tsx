import { useEffect, useState } from 'react'
import { Icon } from './components/Icon.tsx'
import { Native } from './components/Native.tsx'
import { VoiceNotice } from './components/voice.tsx'
import { DialogueScreen } from './screens/DialogueScreen.tsx'
import { Grammar, LessonScreen } from './screens/Grammar.tsx'
import { Home } from './screens/Home.tsx'
import { Listening } from './screens/Listening.tsx'
import { Lists } from './screens/Lists.tsx'
import { ReadingScreen, Readings } from './screens/Read.tsx'
import { SettingsScreen } from './screens/SettingsScreen.tsx'
import { Speak } from './screens/Speak.tsx'
import { Study } from './screens/Study.tsx'
import { Writing, WritingRound } from './screens/Writing.tsx'

const TABS = [
  { id: 'oggi', label: 'Oggi', native: '今日' },
  { id: 'parla', label: 'Parla', native: '会話' },
  { id: 'leggi', label: 'Leggi', native: '読解' },
  { id: 'grammatica', label: 'Grammatica', native: '文法' },
  { id: 'elenchi', label: 'Elenchi', native: '一覧' },
] as const

const readRoute = () => {
  const hash = location.hash.slice(1)
  const known = ['studio', 'ascolto', 'scrittura', 'opzioni', ...TABS.map((t) => t.id)].includes(hash)
  return known || /^(lezione|dialogo|testo|scrittura)-/.test(hash) ? hash : 'oggi'
}

/** La scheda da evidenziare quando si è in una pagina interna. */
const tabOf = (route: string) =>
  route.startsWith('lezione-') ? 'grammatica'
  : route.startsWith('testo-') ? 'leggi'
  : route.startsWith('scrittura') ? 'elenchi'
  : route.startsWith('dialogo-') || route === 'ascolto' ? 'parla'
  : route

function Screen({ route }: { route: string }) {
  if (route === 'parla') return <Speak />
  if (route === 'leggi') return <Readings />
  if (route === 'grammatica') return <Grammar />
  if (route === 'elenchi') return <Lists />
  if (route === 'ascolto') return <Listening />
  if (route === 'scrittura') return <Writing />
  if (route === 'opzioni') return <SettingsScreen />
  if (route.startsWith('lezione-')) return <LessonScreen key={route} id={route.slice(8)} />
  if (route.startsWith('testo-')) return <ReadingScreen key={route} id={route.slice(6)} />
  return <Home />
}

export function App() {
  return <><VoiceNotice /><Routes /></>
}

function Routes() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onChange = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
      // Chi usa tastiera o lettore di schermo riparte dal titolo della nuova schermata.
      requestAnimationFrame(() => document.querySelector('h1')?.focus({ preventScroll: true }))
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  useEffect(() => {
    const label = TABS.find((t) => t.id === tabOf(route))?.label
      ?? { studio: 'Sessione', opzioni: 'Opzioni' }[route]
    document.title = label ? `${label} – Noriba` : 'Noriba'
  }, [route])

  if (route === 'studio') return <Study />
  if (route.startsWith('dialogo-')) return <DialogueScreen key={route} id={route.slice(8)} />
  if (route.startsWith('scrittura-')) return <WritingRound key={route} line={route.slice(10)} />
  return (
    <>
      <header className="bar">
        <div>
          <a className="wordmark" href="#oggi"><b>Noriba</b> <span lang="ja">乗り場</span></a>
          <nav className="tabs" aria-label="Sezioni">
            {TABS.map((t) => (
              <a key={t.id} href={`#${t.id}`} aria-current={tabOf(route) === t.id ? 'page' : undefined}>
                <Native hidden>{t.native}</Native>
                <b>{t.label}</b>
              </a>
            ))}
          </nav>
          <a className="bar-action" href="#opzioni" aria-current={route === 'opzioni' ? 'page' : undefined}>
            <Icon name="settings" />Opzioni
          </a>
        </div>
      </header>
      <main className="page" data-route={route.split('-')[0]}><Screen route={route} /></main>
    </>
  )
}
