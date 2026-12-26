import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useMoldsStore } from './moldsStore'
import { baseline, overcoreValues } from './overcoreTestData'

import { NIKKE_DATABASE_TAB, MOLD_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readFake } from '@/services/sheets/testTables'

const DB = "'NikkeDatabase'!A1:L"
const dbRow = (code: string, name: string, manufacturer: string) => [
  code,
  name,
  'SSR',
  manufacturer,
  'Attacker',
  'Step3',
  'Fire',
  'AR',
  '12',
  '',
  '',
  manufacturer === 'Pilgrim' ? 'TRUE' : 'FALSE',
]

function fakeApi() {
  const values: Record<string, string[][]> = {
    "'AuditLog'!A1:D1": [['savedAt', 'form', 'ranges', 'rows']],
    "'AuditLog'!A:A": [['savedAt']],
    ...overcoreValues(),
    "'Mold'!A1:F1": [[...MOLD_TAB.headers]],
    "'Mold'!A:A": [['date'], ['2026-11-17']],
    [DB]: [
      [...NIKKE_DATABASE_TAB.headers],
      dbRow('5001', 'Elysion', 'ELYSION'),
      dbRow('5002', 'Modernia', 'Pilgrim'),
      dbRow('5003', 'Asuka', 'ABNORMAL'),
      dbRow('5004', 'Maxwell', 'Missilis'),
    ],
  }
  return {
    values,
    getValues: vi.fn(async (_id: string, range: string) => readFake(values, range)),
    ensureRows: vi.fn<SheetsApi['ensureRows']>(async () => {}),
    batchUpdateValues: vi.fn<SheetsApi['batchUpdateValues']>(async (_id, data) => ({
      updatedRanges: data.map((d) => d.range),
    })),
  } satisfies SheetsApi & { values: unknown }
}

beforeEach(() => setActivePinia(createPinia()))

describe('moldsStore', () => {
  it('starts on Purple Mold, the first family, then follows the type pool', async () => {
    const store = useMoldsStore()
    await store.load(fakeApi())
    expect(store.entry.moldType).toBe('Purple Mold')
    store.setMoldType('Pilgrim Mold')
    expect(store.pool.map((n) => n.name)).toEqual(['Modernia'])
  })

  it('drops names outside the new pool when the type changes', async () => {
    const store = useMoldsStore()
    await store.load(fakeApi())
    store.setMoldType('Yellow Mold')
    store.entry.names = ['Elysion', 'Maxwell']
    store.setMoldType('Elysion Mold')
    expect(store.entry.names).toEqual(['Elysion'])
  })

  it('cannot save while the row is invalid', async () => {
    const store = useMoldsStore()
    await store.load(fakeApi())
    expect(store.canSave).toBe(false)
    store.setMoldType('Yellow Mold')
    store.entry.amount = '1'
    expect(store.canSave).toBe(true)
  })

  it('previews HQ shards: busts add 12, HQ Perfect opens take 50, others none', async () => {
    const store = useMoldsStore()
    await store.load(fakeApi())
    store.shards = 62
    store.entry.amount = '3'
    store.setMoldType('HQ Mold')
    expect(store.shardsAfter).toBe(98)
    store.setMoldType('HQ Perfect Mold')
    expect(store.shardsAfter).toBe(-88)
    store.entry.amount = '1'
    expect(store.shardsAfter).toBe(12)
    store.entry.amount = 'x'
    expect(store.shardsAfter).toBeNull()
    store.entry.amount = '1'
    store.setMoldType('Pilgrim Perfect Mold')
    expect(store.shardsAfter).toBeNull()
  })

  it('previews tower shards for the picked manufacturer mold', async () => {
    const store = useMoldsStore()
    await store.load(fakeApi())
    store.towerShards = { 'Pilgrim Perfect Mold': 70 }
    store.entry.amount = '1'
    store.setMoldType('Pilgrim Perfect Mold')
    expect(store.tower).toEqual({ before: 70, after: 20 })
    store.setMoldType('Tetra Perfect Mold') // its tower has no floor to count from
    expect(store.tower).toBeNull()
    store.setMoldType('HQ Mold')
    expect(store.tower).toBeNull()
  })

  it('writes one row with an audit row, then resets', async () => {
    const store = useMoldsStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setMoldType('Yellow Mold')
    store.entry.amount = '5'
    store.entry.names = ['Elysion']
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data[0]).toEqual({
      range: "'Mold'!A3:F3",
      rows: [['2026-11-21', 'Yellow Mold', 5, 1, "'Elysion", '']],
    })
    expect(data[1].rows[0][1]).toBe('Mold')
    expect(store.entry.names).toEqual([])
    expect(store.entry.moldType).toBe('Purple Mold')
    expect(store.status).toBe('saved')
    expect(store.lastSaved).toBe("'Mold'!A3:F3")
  })

  it('writes the Overcore row in the same batch and sets a remark', async () => {
    const store = useMoldsStore()
    const api = fakeApi()
    api.values["'RosterLog'!A1:D"].push(baseline('Modernia'))
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setMoldType('Pilgrim Perfect Mold')
    store.entry.amount = '1'
    store.entry.names = ['Modernia']
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data.map((d) => d.range.split('!')[0])).toEqual([`'Mold'`, `'Overcore'`, `'AuditLog'`])
    expect(data[1].rows).toEqual([['2026-11-21', 'Mold', "'Modernia", 'Pilgrim', '']])
    expect(data[2].rows[0][1]).toBe('Mold')
    expect(store.remark).toMatch(/C8/)
    expect(store.remark).toMatch(/And she's overspec\.$/)
    expect(store.status).toBe('saved')
  })

  it('a failed AllPulls read writes nothing and keeps the entry', async () => {
    const store = useMoldsStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setMoldType('Pilgrim Perfect Mold')
    store.entry.amount = '1'
    store.entry.names = ['Modernia']
    const read = api.getValues.getMockImplementation()!
    api.getValues.mockImplementation(async (id: string, range: string) => {
      if (range.startsWith("'AllPulls'")) throw new Error('no access')
      return read(id, range)
    })
    await store.save(api)
    expect(store.status).toBe('error')
    expect(api.batchUpdateValues).not.toHaveBeenCalled()
    expect(store.remark).toBeNull()
    expect(store.entry.names.length).toBe(1)
  })
})

describe('moldsStore isDirty', () => {
  it('tracks unsaved input and clears once the entry is fresh again', () => {
    setActivePinia(createPinia())
    const store = useMoldsStore()
    expect(store.isDirty).toBe(false)
    store.entry.notes = 'typed'
    expect(store.isDirty).toBe(true)
    store.entry.notes = ''
    expect(store.isDirty).toBe(false)
  })
})

describe('moldsStore discard', () => {
  it('drops the typed entry', () => {
    setActivePinia(createPinia())
    const store = useMoldsStore()
    store.entry.notes = 'typed'
    store.discard()
    expect(store.entry.notes).toBe('')
    expect(store.isDirty).toBe(false)
  })
})
