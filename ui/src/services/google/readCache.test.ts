import { describe, expect, it, vi } from 'vitest'

import { createReadCache, memoryStore, tabOf } from './readCache'
import { SheetsApiError } from './sheetsApi'
import type { SheetsApi } from './sheetsApi'

const HOUR = 3600000
const RL = new SheetsApiError('rate', 429)

function setup(version = 'v1') {
  let t = 1_000_000
  const inner = {
    getValues: vi.fn(async (_id: string, r: string) => [[r]]),
    batchGetValues: vi.fn(async (_id: string, rs: string[]) => rs.map((r) => [[r]])),
    batchUpdateValues: vi.fn(),
    ensureRows: vi.fn(),
  } satisfies SheetsApi
  const store = memoryStore()
  const make = (v = version) => createReadCache(inner, store, v, () => t)
  return { inner, store, make, cache: make(), tick: (ms: number) => (t += ms) }
}

describe('readCache', () => {
  it('parses the tab from a range', () => {
    expect(tabOf("'Roster Log'!A:A")).toBe('Roster Log')
    expect(tabOf("'It''s'!1:1")).toBe("It's")
    expect(tabOf('AllPulls!A1:B2')).toBe('AllPulls')
  })

  it('hits, then batches only the missing ranges', async () => {
    const { cache, inner } = setup()
    await cache.api.getValues('s', "'AllPulls'!A:A")
    expect(await cache.api.getValues('s', "'AllPulls'!A:A")).toEqual([["'AllPulls'!A:A"]])
    expect(inner.getValues).not.toHaveBeenCalled()
    expect(inner.batchGetValues).toHaveBeenCalledTimes(1)
    await cache.api.batchGetValues!('s', ["'AllPulls'!A:A", "'AllPulls'!B:B"])
    expect(inner.batchGetValues).toHaveBeenLastCalledWith(
      's',
      ["'AllPulls'!B:B"],
      'FORMATTED_VALUE',
    )
  })

  it('expires by tier', async () => {
    const { cache, inner, tick } = setup()
    await cache.api.getValues('s', "'AllPulls'!A:A")
    await cache.api.getValues('s', "'Profile'!A:A")
    tick(HOUR + 1)
    await cache.api.getValues('s', "'Profile'!A:A")
    expect(inner.batchGetValues).toHaveBeenCalledTimes(2)
    await cache.api.getValues('s', "'AllPulls'!A:A")
    expect(inner.batchGetValues).toHaveBeenCalledTimes(3)
    tick(6 * HOUR)
    await cache.api.getValues('s', "'Profile'!A:A")
    expect(inner.batchGetValues).toHaveBeenCalledTimes(4)
  })

  it('serves an expired copy on 429 and says how old it is', async () => {
    const { cache, inner, tick } = setup()
    await cache.api.getValues('s', "'AllPulls'!A:A")
    tick(2 * HOUR)
    inner.batchGetValues.mockRejectedValueOnce(RL)
    expect(await cache.api.getValues('s', "'AllPulls'!A:A")).toEqual([["'AllPulls'!A:A"]])
    expect(cache.staleReadAt.value).toBe(1_000_000)
  })

  it('throws the 429 without a copy, and stores nothing from a failed read', async () => {
    const { cache, inner } = setup()
    inner.batchGetValues.mockRejectedValue(RL)
    await expect(cache.api.getValues('s', "'AllPulls'!A:A")).rejects.toBe(RL)
    expect(await cache.tabs()).toEqual([])
  })

  it('does not hide other errors behind a stale copy', async () => {
    const { cache, inner, tick } = setup()
    await cache.api.getValues('s', "'AllPulls'!A:A")
    tick(2 * HOUR)
    inner.batchGetValues.mockRejectedValueOnce(new SheetsApiError('boom', 500))
    await expect(cache.api.getValues('s', "'AllPulls'!A:A")).rejects.toThrow('boom')
  })

  it('misses after a version change and deletes the old keys', async () => {
    const { cache, make, inner, store } = setup()
    await cache.api.getValues('s', "'AllPulls'!A:A")
    await make('v2').api.getValues('s', "'AllPulls'!A:A")
    expect(inner.batchGetValues).toHaveBeenCalledTimes(2)
    expect((await store.list()).map((e) => e.key.split('|')[0])).toEqual(['v2'])
  })

  it('drops one tab, or everything', async () => {
    const { cache, inner } = setup()
    await cache.api.batchGetValues!('s', ["'AllPulls'!A:A", "'Profile'!A:A"])
    await cache.dropTabs(['AllPulls'])
    expect((await cache.tabs()).map((t) => t.tab)).toEqual(['Profile'])
    await cache.api.getValues('s', "'Profile'!A:A")
    expect(inner.batchGetValues).toHaveBeenCalledTimes(1)
    await cache.clear()
    expect(await cache.tabs()).toEqual([])
  })
})
