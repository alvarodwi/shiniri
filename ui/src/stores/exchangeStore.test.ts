import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useExchangeStore } from './exchangeStore'
import { baseline, overcoreValues } from './overcoreTestData'

import { NIKKE_DATABASE_TAB, EXCHANGE_TAB } from '@/config/sheets'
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
  manufacturer === 'ABNORMAL' ? 'TRUE' : 'FALSE',
  manufacturer === 'Pilgrim' ? 'TRUE' : 'FALSE',
]

function fakeApi() {
  const values: Record<string, string[][]> = {
    "'AuditLog'!A1:D1": [['savedAt', 'form', 'ranges', 'rows']],
    "'AuditLog'!A:A": [['savedAt']],
    ...overcoreValues(),
    "'Exchange'!A1:D1": [[...EXCHANGE_TAB.headers]],
    "'Exchange'!A:A": [['date'], ['2026-11-17']],
    [DB]: [
      [...NIKKE_DATABASE_TAB.headers],
      dbRow('5001', 'Modernia', 'Pilgrim'),
      dbRow('5002', 'Asuka', 'ABNORMAL'),
      dbRow('5003', 'Sin', 'Pilgrim'),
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

describe('exchangeStore', () => {
  it('starts on the first source and follows a new one', async () => {
    const store = useExchangeStore()
    await store.load(fakeApi())
    expect(store.entry.source).toBe('Gold Mileage')
    expect(store.pool.length).toBeGreaterThan(0)
    store.setSource('Union Chip')
    expect(store.pool.map((n) => n.name)).toEqual(['Sin'])
  })

  it('clears a target outside the new pool', async () => {
    const store = useExchangeStore()
    await store.load(fakeApi())
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    store.setSource('Silver Mileage')
    expect(store.entry.target).toBe('')
  })

  it('keeps a target that is in the new pool', async () => {
    const store = useExchangeStore()
    await store.load(fakeApi())
    store.setSource('Gold Mileage')
    store.entry.target = 'Sin'
    store.setSource('Union Chip')
    expect(store.entry.target).toBe('Sin')
  })

  it('cannot save while rows is null', async () => {
    const store = useExchangeStore()
    await store.load(fakeApi())
    expect(store.canSave).toBe(false)
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    expect(store.canSave).toBe(true)
  })

  it('writes every copy with one audit row, then resets', async () => {
    const store = useExchangeStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    store.entry.copies = '2'
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data[0]).toEqual({
      range: "'Exchange'!A3:D4",
      rows: [
        ['2026-11-21', "'Asuka", 'Gold Mileage', ''],
        ['2026-11-21', "'Asuka", 'Gold Mileage', ''],
      ],
    })
    expect(data).toHaveLength(2)
    expect(data[1].rows[0][1]).toBe('Exchange')
    expect(store.entry.target).toBe('')
    expect(store.entry.copies).toBe('1')
    expect(store.status).toBe('saved')
    expect(store.lastSaved).toBe("'Exchange'!A3:D4")
  })

  it('writes the Overcore row in the same batch and sets a remark', async () => {
    const store = useExchangeStore()
    const api = fakeApi()
    api.values["'RosterLog'!A1:D"].push(baseline('Asuka'))
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    store.entry.copies = '2'
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data.map((d) => d.range.split('!')[0])).toEqual([
      `'Exchange'`,
      `'Overcore'`,
      `'AuditLog'`,
    ])
    expect(data[1].rows).toEqual([
      ['2026-11-21', 'Exchange', "'Asuka", 'Abnormal', ''],
      ['2026-11-21', 'Exchange', "'Asuka", 'Abnormal', ''],
    ])
    expect(data[2].rows[0][1]).toBe('Exchange')
    expect(store.remark).toMatch(/C9/)
    expect(data[1].rows).toHaveLength(2)
    expect(store.status).toBe('saved')
  })

  it('previews the outcome against the roster and flags the copies past C7', async () => {
    const store = useExchangeStore()
    const api = fakeApi()
    api.values["'RosterLog'!A1:D"].push(baseline('Asuka', '10'))
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    store.entry.copies = '3'
    expect(store.outcome).toEqual({
      from: 10,
      to: 13,
      overcores: [
        { name: 'Asuka', copy: 12 },
        { name: 'Asuka', copy: 13 },
      ],
    })
  })

  it('a failed AllPulls read writes nothing and keeps the entry', async () => {
    const store = useExchangeStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSource('Gold Mileage')
    store.entry.target = 'Asuka'
    store.entry.copies = '2'
    const read = api.getValues.getMockImplementation()!
    api.getValues.mockImplementation(async (id: string, range: string) => {
      if (range.startsWith("'AllPulls'")) throw new Error('no access')
      return read(id, range)
    })
    await store.save(api)
    expect(store.status).toBe('error')
    expect(api.batchUpdateValues).not.toHaveBeenCalled()
    expect(store.remark).toBeNull()
    expect(store.entry.target).toBe('Asuka')
  })
})

describe('exchangeStore isDirty', () => {
  it('tracks unsaved input and clears once the entry is fresh again', () => {
    setActivePinia(createPinia())
    const store = useExchangeStore()
    expect(store.isDirty).toBe(false)
    store.entry.notes = 'typed'
    expect(store.isDirty).toBe(true)
    store.entry.notes = ''
    expect(store.isDirty).toBe(false)
  })
})

describe('exchangeStore discard', () => {
  it('drops the typed entry', () => {
    setActivePinia(createPinia())
    const store = useExchangeStore()
    store.entry.notes = 'typed'
    store.discard()
    expect(store.entry.notes).toBe('')
    expect(store.isDirty).toBe(false)
  })
})
