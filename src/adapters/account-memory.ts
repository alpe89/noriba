import type { User } from '../ports/index.ts'

const KEY = 'noriba-account'

interface Saved {
  /** Chi è collegato adesso. */
  user?: User
  /** L'ultimo account usato: dopo l'uscita i suoi progressi restano visibili. */
  last?: string
  /** Il primo account entrato qui: tiene i progressi che c'erano già sul dispositivo. */
  first?: string
  /** Chi ha scelto di usare l'app senza account: non glielo si chiede a ogni apertura. */
  guest?: boolean
}

function read(): Saved {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    // Senza archivio l'accesso va rifatto alla prossima apertura.
  }
}

/** Ricorda chi è collegato, così l'app si apre subito anche senza rete. */
export const rememberedUser = () => read().user

export function rememberUser(user: User) {
  write({ user, last: user.id, first: read().first ?? user.id })
}

export function forgetUser() {
  const { last, first } = read()
  write({ last, first })
}

export const isGuest = () => Boolean(read().guest)

export const continueAsGuest = () => write({ ...read(), guest: true })

/** Nome da aggiungere all'archivio: niente per il primo account del dispositivo. */
export function storeOwner(): string | undefined {
  const { last, first } = read()
  return last === first ? undefined : last
}
