import type { RemoteRow } from '../domain/sync.ts'
import { SignedOutError, type Account, type RemoteStore, type User } from '../ports/index.ts'

/**
 * L'accesso passa dal nostro stesso dominio (vedi `api/accesso.js`): così il cookie è di prima parte e Safari non lo blocca.
 * Nessuno dei due indirizzi è un segreto: a proteggere i dati sono il token e le regole del database.
 */
const AUTH = '/accesso'
const DATA = 'https://ep-billowing-scene-bg3ptebi.apirest.c-9.eu-central-1.aws.neon.tech/noriba-db/rest/v1'
const VERIFIER = 'neon_auth_session_verifier'
const PAGE = 1000
const BATCH = 500

const expiry = (jwt: string): number => {
  try {
    return JSON.parse(atob(jwt.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000
  } catch {
    return 0
  }
}

async function check(response: Response): Promise<Response> {
  if (response.status === 401) throw new SignedOutError('Accesso scaduto')
  if (!response.ok) throw new Error(`Errore del server: ${response.status}`)
  return response
}

export function createNeon() {
  let token: string | undefined

  /** Chiede chi è collegato e, insieme, un nuovo token per i dati. */
  async function session(verifier?: string): Promise<User | undefined> {
    const query = verifier ? `?${VERIFIER}=${encodeURIComponent(verifier)}` : ''
    const response = await check(await fetch(`${AUTH}/get-session${query}`, { cache: 'no-store' }))
    const body = await response.json()
    token = response.headers.get('set-auth-jwt') ?? undefined
    return body?.user && { id: body.user.id, email: body.user.email, name: body.user.name }
  }

  async function data(path: string, init: RequestInit = {}): Promise<Response> {
    // Il token dura un quarto d'ora: si rinnova un minuto prima.
    if (!token || expiry(token) < Date.now() + 60_000) await session()
    if (!token) throw new SignedOutError('Nessuno è collegato')
    return check(await fetch(`${DATA}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    }))
  }

  const post = (path: string, body: object) =>
    fetch(`${AUTH}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(check)

  const account: Account = {
    async signIn() {
      const response = await post('/sign-in/social', { provider: 'google', callbackURL: `${location.origin}/`, disableRedirect: true })
      const { url } = await response.json()
      location.assign(url)
    },
    async signOut() {
      token = undefined
      await post('/sign-out', {})
    },
  }

  const remote: RemoteStore = {
    async pull(course, since) {
      const rows: RemoteRow[] = []
      for (;;) {
        const query = `?select=id,data,updated&course=eq.${course}&updated=gte.${since}&order=updated,id&limit=${PAGE}&offset=${rows.length}`
        const page: RemoteRow[] = await (await data(`/progress${query}`)).json()
        rows.push(...page)
        if (page.length < PAGE) return rows
      }
    },
    async push(course, rows) {
      for (let i = 0; i < rows.length; i += BATCH) {
        await data('/progress?on_conflict=user_id,course,id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(rows.slice(i, i + BATCH).map((r) => ({ course, ...r }))),
        })
      }
    },
  }

  return {
    account,
    remote,
    /** Al ritorno da Google l'indirizzo porta un codice da scambiare con la sessione. */
    async completeSignIn(): Promise<{ user?: User; error?: string } | undefined> {
      const url = new URL(location.href)
      const verifier = url.searchParams.get(VERIFIER)
      const failed = url.searchParams.get('error')
      if (!verifier && !failed) return undefined
      for (const p of [VERIFIER, 'error', 'error_description']) url.searchParams.delete(p)
      history.replaceState(null, '', url)
      if (!verifier) return { error: 'Google non ha completato l’accesso. Riprova.' }
      try {
        const user = await session(verifier)
        if (!user) return { error: 'L’accesso non è andato a buon fine. Riprova.' }
        const allowed = await (await data('/rpc/is_allowed', { method: 'POST', body: '{}' })).json()
        if (allowed === true) return { user }
        await account.signOut().catch(() => {})
        return { error: `${user.email} non è tra gli account abilitati.` }
      } catch {
        return { error: 'Non riesco a completare l’accesso. Controlla la rete e riprova.' }
      }
    },
  }
}
