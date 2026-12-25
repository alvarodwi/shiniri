import { beforeEach, expect, it, vi } from 'vitest'

import { asked } from '@/testing/server'

// A reload of the tab: the module starts over and finds only what sessionStorage kept.
const reload = async () => {
  vi.resetModules()
  return import('./auth')
}

beforeEach(() => sessionStorage.clear())

it('asks for a token once, for callers at the same time and later', async () => {
  const auth = await reload()
  expect(auth.hasFreshToken()).toBe(false)
  expect(await Promise.all([auth.getToken(), auth.getToken()])).toEqual([
    'test-token',
    'test-token',
  ])
  await auth.getToken()
  expect(asked('/api/token')).toBe(1)
  await auth.getToken({ forceRefresh: true })
  expect(asked('/api/token')).toBe(2)
})

it('keeps the token over a reload, until signing out', async () => {
  await (await reload()).getToken()
  const auth = await reload()
  expect(auth.hasFreshToken()).toBe(true)
  auth.signOut()
  expect((await reload()).hasFreshToken()).toBe(false)
})

it.each([
  ['expires within 5 minutes', { token: 'old', expiresAt: Date.now() + 4 * 60_000 }],
  ['has no expiry', { token: 'old' }],
])('does not use a stored token that %s', async (_, stored) => {
  sessionStorage.setItem('shiniri.token', JSON.stringify(stored))
  expect(await (await reload()).getToken()).toBe('test-token')
})

it('ignores a stored value it cannot read', async () => {
  sessionStorage.setItem('shiniri.token', '{')
  expect((await reload()).hasFreshToken()).toBe(false)
})
