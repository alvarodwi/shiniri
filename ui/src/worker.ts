// The only server code: static assets plus GET /api/token (see docs/decisions/0009).
// Keep it free of app imports; wrangler bundles it on its own.

export interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> }
  SERVICE_ACCOUNT_KEY: string // the service account JSON key, as a Worker secret
  TEAM_DOMAIN: string // e.g. myteam.cloudflareaccess.com
  POLICY_AUD: string // the Access app's AUD tag
  DEV?: string // "1" in .dev.vars: skip the Access check under wrangler dev
}

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets'

const b64u = (b: ArrayBuffer | string): string =>
  btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const fromB64u = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const json = (o: unknown): string => b64u(JSON.stringify(o))

type Jwk = { kid?: string; [k: string]: unknown }

/** True when `jwt` is signed by one of `keys` and has the right audience, issuer and expiry. */
export async function verifyAccessJwt(
  jwt: string,
  keys: Jwk[],
  aud: string,
  teamDomain: string,
  now = Date.now(),
): Promise<boolean> {
  try {
    const [h, p, s] = jwt.split('.')
    if (!h || !p || !s) return false
    const header = JSON.parse(new TextDecoder().decode(fromB64u(h))) as {
      kid?: string
      alg?: string
    }
    const claims = JSON.parse(new TextDecoder().decode(fromB64u(p))) as {
      aud?: string[]
      iss?: string
      exp?: number
    }
    const jwk = keys.find((k) => k.kid === header.kid)
    if (!jwk || header.alg !== 'RS256') return false
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk as never, // Node's types lack the global JsonWebKey
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      fromB64u(s),
      new TextEncoder().encode(`${h}.${p}`),
    )
    return (
      ok &&
      !!aud &&
      !!claims.aud?.includes(aud) &&
      claims.iss === `https://${teamDomain}` &&
      typeof claims.exp === 'number' &&
      claims.exp * 1000 > now
    )
  } catch {
    return false
  }
}

/** Exchanges a service account key for a `spreadsheets` access token. */
export async function mintToken(
  keyJson: string,
  fetcher: typeof fetch = fetch,
  now = Date.now(),
): Promise<{ token: string; expiresIn: number }> {
  const sa = JSON.parse(keyJson) as { client_email: string; private_key: string }
  const iat = Math.floor(now / 1000)
  const unsigned = `${json({ alg: 'RS256', typ: 'JWT' })}.${json({
    iss: sa.client_email,
    scope: SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat,
    exp: iat + 3600,
  })}`
  const pem = sa.private_key.replace(/-----[A-Z ]+-----|\s/g, '')
  const key = await crypto.subtle.importKey(
    'pkcs8',
    fromB64u(pem.replaceAll('+', '-').replaceAll('/', '_')),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  const res = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${b64u(sig)}`,
    }),
  })
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`)
  const body = (await res.json()) as { access_token: string; expires_in: number }
  return { token: body.access_token, expiresIn: body.expires_in }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname !== '/api/token') return env.ASSETS.fetch(req)
    if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 })
    // DEV only counts on localhost, so a stray DEV=1 in production cannot skip Access.
    if (!(env.DEV === '1' && new URL(req.url).hostname === 'localhost')) {
      const jwt = req.headers.get('Cf-Access-Jwt-Assertion')
      const certs = jwt
        ? await fetch(`https://${env.TEAM_DOMAIN}/cdn-cgi/access/certs`)
            .then((r) => r.json() as Promise<{ keys: Jwk[] }>)
            .catch(() => null)
        : null
      if (
        !jwt ||
        !certs ||
        !(await verifyAccessJwt(jwt, certs.keys, env.POLICY_AUD, env.TEAM_DOMAIN))
      )
        return new Response('Forbidden', { status: 403 })
    }
    try {
      return Response.json(await mintToken(env.SERVICE_ACCOUNT_KEY), {
        headers: { 'cache-control': 'no-store' },
      })
    } catch {
      return new Response('Token mint failed', { status: 502 })
    }
  },
}
