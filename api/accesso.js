// Fa passare l'accesso dal nostro dominio: così il cookie è di prima parte e Safari non lo blocca.
// Un semplice rewrite non basta, perché Neon rifiuta le richieste che portano il nome di un altro sito.
const AUTH = 'https://ep-billowing-scene-bg3ptebi.neonauth.c-9.eu-central-1.aws.neon.tech/noriba-db/auth'
const PATHS = { 'get-session': 'GET', 'sign-in/social': 'POST', 'sign-out': 'POST' }
const COOKIE = '__Secure-neon-auth'

async function handle(request) {
  const url = new URL(request.url)
  const path = url.searchParams.get('path') ?? ''
  if (!Object.hasOwn(PATHS, path) || PATHS[path] !== request.method) return new Response('Non trovato', { status: 404 })
  url.searchParams.delete('path')

  const headers = new Headers({ 'x-neon-auth-middleware': 'true', origin: request.headers.get('origin') ?? url.origin })
  for (const name of ['user-agent', 'content-type']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const cookies = (request.headers.get('cookie') ?? '').split(/;\s*/).filter((c) => c.startsWith(COOKIE))
  if (cookies.length) headers.set('cookie', cookies.join('; '))

  const upstream = await fetch(`${AUTH}/${path}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === 'POST' ? await request.text() : undefined,
    redirect: 'manual',
  })
  const answer = new Headers({ 'cache-control': 'no-store' })
  for (const name of ['content-type', 'set-auth-jwt']) {
    const value = upstream.headers.get(name)
    if (value) answer.set(name, value)
  }
  for (const cookie of upstream.headers.getSetCookie())
    answer.append('set-cookie', cookie.replace(/;\s*Partitioned/i, '').replace(/SameSite=None/i, 'SameSite=Lax'))
  return new Response(await upstream.text(), { status: upstream.status, headers: answer })
}

export const GET = handle
export const POST = handle
