import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useEquipStore } from './equipStore'

import { EQUIP_COMPARE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'

const header = [...EQUIP_COMPARE_TAB.headers]
const apiWith = (getValues: SheetsApi['getValues']) =>
  ({ getValues, batchUpdateValues: vi.fn(), ensureRows: vi.fn() }) satisfies SheetsApi

beforeEach(() => setActivePinia(createPinia()))

describe('equipStore', () => {
  it('load fills rows and returns to idle', async () => {
    const store = useEquipStore()
    await store.load(apiWith(async () => [header, ['Tetra', 'Attacker', 'Helmet', '1', '0', '1']]))
    expect(store.rows).toHaveLength(1)
    expect(store.status).toBe('idle')
  })

  it('load records the error message when the read fails', async () => {
    const store = useEquipStore()
    await store.load(
      apiWith(async () => {
        throw new Error('Sheets API 403')
      }),
    )
    expect(store.error).toBe('Sheets API 403')
    expect(store.status).toBe('idle')
  })
})
