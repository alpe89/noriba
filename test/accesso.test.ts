import { afterEach, expect, it, vi } from 'vitest'
// @ts-expect-error funzione di Vercel, in JavaScript semplice
import { GET, POST } from '../api/accesso.js'

afterEach(() => vi.unstubAllGlobals())

it('inoltra solo i cookie dell’accesso e li rende di prima parte', async () => {
  const upstream = vi.fn(async (_url: string, _init: RequestInit) => new Response('null', {
    headers: [['set-cookie', '__Secure-neon-auth.a=1; Path=/; Secure; SameSite=None; Partitioned'], ['set-cookie', '__Secure-neon-auth.b=2'], ['set-auth-jwt', 'tok'], ['x-altro', 'no']],
  }))
  vi.stubGlobal('fetch', upstream)
  const answer: Response = await GET(new Request('https://noriba.test/api/accesso?path=get-session&neon_auth_session_verifier=v', {
    headers: { cookie: 'altro=1; __Secure-neon-auth.a=0', 'x-forwarded-host': 'noriba.test' },
  }))
  const [url, init] = upstream.mock.calls[0]!
  const headers = init.headers as Headers
  expect(url).toMatch(/\/auth\/get-session\?neon_auth_session_verifier=v$/)
  expect(headers.get('cookie')).toBe('__Secure-neon-auth.a=0')
  expect(headers.get('x-forwarded-host')).toBeNull()
  expect(answer.headers.getSetCookie()).toEqual(['__Secure-neon-auth.a=1; Path=/; Secure; SameSite=Lax', '__Secure-neon-auth.b=2'])
  expect(answer.headers.get('set-auth-jwt')).toBe('tok')
  expect(answer.headers.get('x-altro')).toBeNull()
})

it('non apre altri indirizzi del servizio', async () => {
  vi.stubGlobal('fetch', vi.fn())
  for (const path of ['admin/list-users', '../altro', 'toString', 'sign-out'])
    expect((await GET(new Request(`https://noriba.test/api/accesso?path=${path}`))).status).toBe(404)
  expect((await POST(new Request('https://noriba.test/api/accesso?path=sign-up/email', { method: 'POST' }))).status).toBe(404)
  expect(fetch).not.toHaveBeenCalled()
})
