import { useState, useSyncExternalStore } from 'react'
import type { SyncStatus } from '../../application/sync-service.ts'
import type { AccountAccess } from '../context.ts'

export function SignInButton({ signIn, error }: Pick<AccountAccess, 'signIn' | 'error'>) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(error ?? '')
  const start = () => {
    setBusy(true)
    setMessage('')
    signIn().catch(() => {
      setBusy(false)
      setMessage('Non riesco ad aprire la pagina di Google. Controlla la rete e riprova.')
    })
  }
  return (
    <>
      <button type="button" className="primary" onClick={start} disabled={busy}>{busy ? 'Apro Google…' : 'Accedi con Google'}</button>
      <p role="status" className="message">{message}</p>
    </>
  )
}

const describe = ({ phase, at }: SyncStatus): string => ({
  waiting: 'In attesa di sincronizzare.',
  syncing: 'Sincronizzo…',
  done: at ? `Sincronizzato alle ${new Date(at).toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}.` : '',
  failed: 'Il server non risponde. I progressi restano qui e partono appena possibile.',
  'signed-out': 'L’accesso è scaduto. Rientra per riprendere la sincronizzazione: qui non si è perso niente.',
})[phase]

export function AccountSection({ user, error, sync, signIn, signOut }: AccountAccess) {
  const status = useSyncExternalStore(sync.subscribe, sync.getStatus)
  const [message, setMessage] = useState('')
  const leave = () => signOut().catch(() => setMessage('Per uscire serve la rete. Riprova tra poco.'))
  return (
    <section>
      <h2>Account</h2>
      {user ? (
        <>
          <p>Accesso fatto come <b className="account-name">{user.email}</b></p>
          <p role="status" className="note">{describe(status)}</p>
          {status.phase === 'signed-out' && <SignInButton signIn={signIn} error={undefined} />}
          <div className="pair">
            <button type="button" className="secondary" onClick={() => void sync.sync()} disabled={status.phase === 'syncing'}>Sincronizza ora</button>
            <button type="button" className="secondary" onClick={leave}>Esci</button>
          </div>
          <p role="status" className="message">{message}</p>
        </>
      ) : (
        <>
          <p>Con un account ritrovi gli stessi progressi su telefono e computer. Il primo account che entra qui prende anche quelli già presenti sul dispositivo.</p>
          <SignInButton signIn={signIn} error={error} />
          <p className="note">Possono entrare solo le persone invitate. Senza account l’app funziona lo stesso.</p>
        </>
      )}
    </section>
  )
}
