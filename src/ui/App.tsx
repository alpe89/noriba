import { useEffect, useState } from 'react'
import { Home } from './Home.tsx'
import { Lists } from './Lists.tsx'
import { Listening } from './Listening.tsx'
import { SettingsScreen } from './Settings.tsx'
import { Study } from './Study.tsx'

const TABS = [
  { id: 'oggi', label: 'Oggi', native: '今日' },
  { id: 'ascolto', label: 'Ascolto', native: '聴解' },
  { id: 'elenchi', label: 'Elenchi', native: '一覧' },
  { id: 'opzioni', label: 'Opzioni', native: '設定' },
] as const
type Route = (typeof TABS)[number]['id'] | 'studio'

const readRoute = (): Route => {
  const hash = location.hash.slice(1)
  return hash === 'studio' || TABS.some((t) => t.id === hash) ? (hash as Route) : 'oggi'
}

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
  return (
    <>
      <main>
        {route === 'oggi' && <Home />}
        {route === 'ascolto' && <Listening />}
        {route === 'elenchi' && <Lists />}
        {route === 'opzioni' && <SettingsScreen />}
      </main>
      <nav className="tabs" aria-label="Sezioni">
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id}`} aria-current={route === t.id ? 'page' : undefined}>
            <span lang="ja" aria-hidden="true">{t.native}</span>
            {t.label}
          </a>
        ))}
      </nav>
    </>
  )
}
