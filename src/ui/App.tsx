import { useEffect, useState } from 'react'
import { DialogueScreen, Speak } from './Speak.tsx'
import { Grammar, LessonScreen } from './Grammar.tsx'
import { Home } from './Home.tsx'
import { Lists } from './Lists.tsx'
import { Listening } from './Listening.tsx'
import { ReadingScreen, Readings } from './Read.tsx'
import { SettingsScreen } from './Settings.tsx'
import { Study } from './Study.tsx'

const TABS = [
  { id: 'oggi', label: 'Oggi', native: '今日' },
  { id: 'parla', label: 'Parla', native: '会話' },
  { id: 'leggi', label: 'Leggi', native: '読解' },
  { id: 'grammatica', label: 'Grammatica', native: '文法' },
  { id: 'elenchi', label: 'Elenchi', native: '一覧' },
] as const

const readRoute = () => {
  const hash = location.hash.slice(1)
  const known = ['studio', 'ascolto', 'opzioni', ...TABS.map((t) => t.id)].includes(hash)
  return known || /^(lezione|dialogo|testo)-/.test(hash) ? hash : 'oggi'
}

/** La scheda da evidenziare quando si è in una pagina interna. */
const tabOf = (route: string) =>
  route.startsWith('lezione-') ? 'grammatica' : route.startsWith('dialogo-') || route === 'ascolto' ? 'parla' : route

export function App() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onChange = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  if (route === 'studio') return <Study />
  if (route.startsWith('testo-')) return <ReadingScreen key={route} id={route.slice(6)} />
  return (
    <>
      <main>
        {route === 'oggi' && <Home />}
        {route === 'parla' && <Speak />}
        {route.startsWith('dialogo-') && <DialogueScreen key={route} id={route.slice(8)} />}
        {route === 'leggi' && <Readings />}
        {route === 'grammatica' && <Grammar />}
        {route.startsWith('lezione-') && <LessonScreen id={route.slice(8)} />}
        {route === 'ascolto' && <Listening />}
        {route === 'elenchi' && <Lists />}
        {route === 'opzioni' && <SettingsScreen />}
      </main>
      <nav className="tabs" aria-label="Sezioni">
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id}`} aria-current={tabOf(route) === t.id ? 'page' : undefined}>
            <span lang="ja" aria-hidden="true">{t.native}</span>
            {t.label}
          </a>
        ))}
      </nav>
    </>
  )
}
