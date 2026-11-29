// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

import worker, { mintToken, verifyAccessJwt } from './worker'
import type { Env } from './worker'

const RS = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
const b64u = (b: ArrayBuffer | string) =>
  Buffer.from(typeof b === 'string' ? b : new Uint8Array(b)).toString('base64url')

async function setup() {
  const pair = await crypto.subtle.generateKey(
    { ...RS, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['sign', 'verify'],
  )
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
  const sign = async (claims: object, kid = 'k1') => {
    const body = `${b64u(JSON.stringify({ alg: 'RS256', kid }))}.${b64u(JSON.stringify(claims))}`
    const sig = await crypto.subtle.sign(RS, pair.privateKey, new TextEncoder().encode(body))
    return `${body}.${b64u(sig)}`
  }
  return { pair, jwk, sign }
}

const good = { aud: ['AUD'], iss: 'https://t.example.com', exp: Date.now() / 1000 + 600 }

describe('verifyAccessJwt', () => {
  it('accepts a valid token and rejects bad aud, issuer, expiry, kid and signature', async () => {
    const { jwk, sign } = await setup()
    const check = (jwt: string) => verifyAccessJwt(jwt, [jwk], 'AUD', 't.example.com')
    expect(await check(await sign(good))).toBe(true)
    expect(await check(await sign({ ...good, aud: ['other'] }))).toBe(false)
    expect(await check(await sign({ ...good, iss: 'https://evil.com' }))).toBe(false)
    expect(await check(await sign({ ...good, exp: 1 }))).toBe(false)
    expect(await check(await sign(good, 'unknown'))).toBe(false)
    const [h, p] = (await sign(good)).split('.')
    expect(await check(`${h}.${p}.AAAA`)).toBe(false)
    expect(await check('garbage')).toBe(false)
  })
})

describe('mintToken', () => {
  it('posts a signed jwt-bearer assertion and returns the access token', async () => {
    const { pair } = await setup()
    const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString(
      'base64',
    )
    const key = JSON.stringify({
      client_email: 'sa@x.iam',
      private_key: `-----BEGIN PRIVATE KEY-----\n${pkcs8}\n-----END PRIVATE KEY-----\n`,
    })
    const fetcher = vi.fn(async (_u: unknown, init?: RequestInit) => {
      const assertion = (init!.body as URLSearchParams).get('assertion')!
      const claims = JSON.parse(Buffer.from(assertion.split('.')[1]!, 'base64url').toString())
      expect(claims.iss).toBe('sa@x.iam')
      expect(claims.scope).toContain('spreadsheets')
      return Response.json({ access_token: 'tok', expires_in: 3599 })
    })
    expect(await mintToken(key, fetcher as unknown as typeof fetch)).toEqual({
      token: 'tok',
      expiresIn: 3599,
    })
  })
})

describe('worker', () => {
  it('skips Access only for DEV=1 on localhost', async () => {
    const env = { DEV: '1', SERVICE_ACCOUNT_KEY: 'bad' } as unknown as Env
    expect((await worker.fetch(new Request('http://localhost/api/token'), env)).status).toBe(502)
    expect((await worker.fetch(new Request('https://x/api/token'), env)).status).toBe(403)
  })

  it('returns 403 on /api/token without an Access JWT, passes other paths to assets', async () => {
    const env = { ASSETS: { fetch: async () => new Response('asset') } } as unknown as Env
    expect((await worker.fetch(new Request('https://x/api/token'), env)).status).toBe(403)
    expect(await (await worker.fetch(new Request('https://x/'), env)).text()).toBe('asset')
  })
})
