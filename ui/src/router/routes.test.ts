import { expect, it, vi } from 'vitest'

import { router } from './index'

import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { GROUPS } from '@/services/report'
import { useSheetsApi } from '@/stores/authStore'
import { address, openApp, text } from '@/testing/app'

// A new page is in here by itself. One with a parameter needs its values.
const PARAMS: Record<string, string[]> = {
  '/stats/:group': GROUPS.map((g) => `/stats/${g.id}`),
}
// What the made-up sheet makes a page say.
const ALERTS: Record<string, string[]> = {
  '/journal/outpost': [
    "The level table has no cost row for every level before 810, so the total can't be worked out.",
  ],
}
const paths = router
  .getRoutes()
  .filter((r) => !r.redirect)
  .flatMap((r) => PARAMS[r.path] ?? [r.path])

it.each(paths)('opens %s', async (path) => {
  const logged = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  useSheetsApi(createMockSheetsApi(MOCK_SHEETS))
  const app = await openApp(path)
  await vi.waitFor(() => {
    expect(text(app.get('main'))).not.toBe('')
    expect(app.find('main[aria-busy=true]').exists()).toBe(false)
  })
  // Reads go through the cache in a few steps, and a late one can still fail.
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(address()).toBe(path)
  expect(app.findAll('[role=alert]').map(text)).toEqual(ALERTS[path] ?? [])
  for (const log of logged) expect(log.mock.calls).toEqual([])
})
