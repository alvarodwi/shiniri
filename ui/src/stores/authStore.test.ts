import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'

import { cachedSheetsApi, readCache, sheetsApi, useAuthStore, useSheetsApi } from './authStore'

import type { SheetsApi } from '@/services/google/sheetsApi'

describe('sheetsApi', () => {
  it('forwards to the implementation installed with useSheetsApi', async () => {
    const fake = {
      getValues: vi.fn(async () => [['x']]),
      batchUpdateValues: vi.fn(async () => ({ updatedRanges: ['r'] })),
      ensureRows: vi.fn(async () => {}),
    } satisfies SheetsApi
    useSheetsApi(fake)
    expect(await sheetsApi.getValues('id', "'T'!A:A", 'UNFORMATTED_VALUE')).toEqual([['x']])
    expect(fake.getValues).toHaveBeenCalledWith('id', "'T'!A:A", 'UNFORMATTED_VALUE')
    expect(await sheetsApi.batchUpdateValues('id', [])).toEqual({ updatedRanges: ['r'] })
  })
})

describe('sheetsApi and the read cache', () => {
  const fake = () =>
    ({
      getValues: vi.fn(async (_id: string, r: string) => [[r]]),
      batchGetValues: vi.fn(async (_id: string, rs: string[]) => rs.map((r) => [[r]])),
      batchUpdateValues: vi.fn(async () => ({
        updatedRanges: ["'AllPulls'!A5:G5", "'AuditLog'!A9:D9"],
      })),
      ensureRows: vi.fn(async () => {}),
    }) satisfies SheetsApi

  it('forwards batchGetValues, and falls back to getValues when the impl has none', async () => {
    const f = fake()
    useSheetsApi(f)
    await sheetsApi.batchGetValues!('id', ['a', 'b'])
    expect(f.batchGetValues).toHaveBeenCalledWith('id', ['a', 'b'], undefined)
    const plain = { ...fake(), batchGetValues: undefined }
    useSheetsApi(plain)
    expect(await sheetsApi.batchGetValues!('id', ['a'], 'UNFORMATTED_VALUE')).toEqual([[['a']]])
  })

  it('a write drops the written tabs and AuditLog, and leaves other tabs', async () => {
    const f = fake()
    useSheetsApi(f)
    await readCache.clear()
    await cachedSheetsApi.batchGetValues!('id', [
      "'AllPulls'!A:A",
      "'AuditLog'!A:A",
      "'Profile'!A:A",
    ])
    await sheetsApi.batchUpdateValues('id', [])
    expect((await readCache.tabs()).map((t) => t.tab)).toEqual(['Profile'])
  })

  it('sign-out clears the cache', async () => {
    useSheetsApi(fake())
    await cachedSheetsApi.getValues('id', "'Profile'!A:A")
    await useAuthStore(createPinia()).signOut()
    expect(await readCache.tabs()).toEqual([])
  })
})
