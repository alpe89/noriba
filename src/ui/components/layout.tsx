import { useEffect, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { Native } from './Native.tsx'
import { ProgressTrack, type LineColor } from './rail.tsx'

/** Titolo di sezione: giapponese in grande, italiano accanto, così il significato è sempre leggibile. */
export function PageHead({ native, title, children }: { native: string; title: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <h1 tabIndex={-1}>
        <Native>{native}</Native>
        <span>{title}</span>
      </h1>
      {children && <p>{children}</p>}
    </header>
  )
}

interface FocusProps {
  exit: { href: string; label: string }
  line: LineColor
  /** Omesso quando non c'è un avanzamento da mostrare. */
  progress?: { value: number; total: number; label: string }
  action?: ReactNode
  children: ReactNode
  dock: ReactNode
}

/** Modalità di concentrazione: niente navigazione, contenuto al centro, azioni ferme sotto il pollice. */
export function Focus({ exit, line, progress, action, children, dock }: FocusProps) {
  // Con la tastiera aperta la parte visibile si accorcia: il layout la segue e i comandi restano raggiungibili.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    const sync = () => {
      root.style.setProperty('--vh', `${vv.height}px`)
      root.style.setProperty('--vt', `${vv.offsetTop}px`)
    }
    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    return () => {
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
      root.style.removeProperty('--vh')
      root.style.removeProperty('--vt')
    }
  }, [])

  const width = progress ? String(progress.total).length : 0
  return (
    <div className="focus" data-line={line}>
      <header className="focus-bar">
        <a className="bar-action" href={exit.href}><Icon name="close" />{exit.label}</a>
        <span className="count">
          {progress && <>{String(progress.value).padStart(width, '0')}<span>/{progress.total}</span></>}
        </span>
        <span className="focus-extra">{action}</span>
      </header>
      {progress
        ? <ProgressTrack value={progress.value} total={progress.total} line={line} label={progress.label} />
        : <span className="progress" aria-hidden="true" />}
      <main className="focus-body">{children}</main>
      <footer className="dock"><div>{dock}</div></footer>
    </div>
  )
}
