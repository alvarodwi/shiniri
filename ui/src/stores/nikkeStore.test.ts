import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useNikkeStore } from './nikkeStore'

import { NIKKE_DATABASE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'

const header = [...NIKKE_DATABASE_TAB.headers]
const row = ['5001', 'Rapi', 'SSR', 'ELYSION', 'Attacker', 'Step3', 'Fire', 'AR', '10']

const apiWith = (getValues: SheetsApi['getValues']) =>
  ({ getValues, batchUpdateValues: vi.fn(), ensureRows: vi.fn() }) satisfies SheetsApi

beforeEach(() => setActivePinia(createPinia()))

describe('nikkeStore', () => {
  it('load fills nikkes and returns to idle', async () => {
    const store = useNikkeStore()
    await store.load(apiWith(async () => [header, row]))
    expect(store.nikkes).toHaveLength(1)
    expect(store.status).toBe('idle')
    expect(store.error).toBeNull()
  })

  it('load records the error message when the read fails', async () => {
    const store = useNikkeStore()
    await store.load(
      apiWith(async () => {
        throw new Error('Sheets API 403')
      }),
    )
    expect(store.error).toBe('Sheets API 403')
    expect(store.status).toBe('idle')
  })

  it('load ignores a second call while loading', async () => {
    const getValues = vi.fn<SheetsApi['getValues']>(async () => [header, row])
    const store = useNikkeStore()
    await Promise.all([store.load(apiWith(getValues)), store.load(apiWith(getValues))])
    // One header-row read means one load.
    expect(getValues.mock.calls.filter((c) => String(c[1]).endsWith('!1:1'))).toHaveLength(1)
  })
})
