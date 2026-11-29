import type { TokenGetter } from './sheetsApi'

// Token is kept in sessionStorage so a reload in the same tab skips the fetch until it expires (~1h).
const STORAGE_KEY = 'shiniri.token'
type Cached = { token: string; expiresAt: number }

function readStored(): Cached | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Cached | null
    return c && typeof c.token === 'string' && typeof c.expiresAt === 'number' ? c : null
  } catch {
    return null
  }
}

function store(c: Cached | null): void {
  cached = c
  try {
    if (c) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(c))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (private mode etc.): memory-only.
  }
}

let cached: Cached | null = readStored()
let pending: Promise<string> | null = null

// Refresh 5 min early so the token outlives the save-time reads that follow the tap.
const isFresh = (c: Cached | null): c is Cached => !!c && c.expiresAt - 5 * 60_000 > Date.now()

export const hasFreshToken = (): boolean => isFresh(cached)

export const getToken: TokenGetter = async (opts) => {
  if (!opts?.forceRefresh && isFresh(cached)) return cached.token
  pending ??= (async () => {
    const res = await fetch('/api/token')
    if (!res.ok)
      throw new Error(
        res.status === 403 ? 'Session expired, reload.' : `Token request failed (${res.status}).`,
      )
    const { token, expiresIn } = (await res.json()) as { token: string; expiresIn: number }
    store({ token, expiresAt: Date.now() + expiresIn * 1000 })
    return token
  })().finally(() => {
    pending = null
  })
  return pending
}

export function signOut(): void {
  store(null)
}
