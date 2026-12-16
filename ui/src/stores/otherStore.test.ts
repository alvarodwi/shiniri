import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useOtherStore } from './otherStore'
import { baseline, overcoreValues } from './overcoreTestData'

import { NIKKE_DATABASE_TAB, EXTRA_TAB } from '@/config/sheets'
import type { Banner } from '@/services/banner/banners'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readFake } from '@/services/sheets/testTables'

const DB = "'NikkeDatabase'!A1:L"
const dbRow = (code: string, name: string, manufacturer: string, id = '12', limited = false) => [
  code,
  name,
  'SSR',
  manufacturer,
  'Attacker',
  'Step3',
  'Fire',
  'AR',
  id,
  '',
  limited ? 'TRUE' : 'FALSE',
  manufacturer === 'Pilgrim' ? 'TRUE' : 'FALSE',
]

function fakeApi() {
  const values: Record<string, string[][]> = {
    "'AuditLog'!A1:D1": [['savedAt', 'form', 'ranges', 'rows']],
    "'AuditLog'!A:A": [['savedAt']],
    ...overcoreValues(),
    "'Extra'!A1:I1": [[...EXTRA_TAB.headers]],
    "'Extra'!A:A": [['date'], ['2026-11-17']],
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

beforeEach(() => {
  setActivePinia(createPinia())
  // load() reads banners.json; no file here, and no request to a dev server that isn't running.
  vi.stubGlobal('fetch', async () => ({ ok: false }))
})

describe('otherStore', () => {
  it('prunes Guaranteed SSR fields when switching to Welfare Unit', async () => {
    const store = useOtherStore()
    await store.load(fakeApi())
    store.setSourceType('Guaranteed SSR')
    Object.assign(store.entry, { names: ['Yan', 'Grave'], gems: '6600', times: '31' })
    store.setSourceType('Welfare Unit')
    expect(store.entry.names).toEqual(['Yan'])
    expect(store.entry.gems).toBe('')
    expect(store.entry.times).toBe('')
  })

  it('clears rateUpName when leaving Free Pulls', async () => {
    const store = useOtherStore()
    await store.load(fakeApi())
    store.setSourceType('Free Pulls')
    store.entry.rateUpName = 'Scarlet: Goddeath'
    store.setSourceType('Welfare Pass')
    expect(store.entry.rateUpName).toBe('')
  })

  it('clears sourceInfo when switching to Free Pulls', async () => {
    const store = useOtherStore()
    await store.load(fakeApi())
    store.setSourceType('Welfare Unit')
    store.entry.sourceInfo = '3.5 Anniv'
    store.setSourceType('Free Pulls')
    expect(store.entry.sourceInfo).toBe('')
  })

  it('cannot save while rows is null', async () => {
    const store = useOtherStore()
    await store.load(fakeApi())
    expect(store.canSave).toBe(false)
  })

  it('writes every copy with one audit row, then resets', async () => {
    const store = useOtherStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSourceType('Welfare Unit')
    Object.assign(store.entry, { sourceInfo: '3.5 Anniv', names: ['Asuka'], copies: '2' })
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    const row = ['2026-11-21', 'Welfare Unit', "'3.5 Anniv", '', '', 1, 1, "'Asuka", '']
    expect(data[0]).toEqual({ range: "'Extra'!A3:I4", rows: [row, row] })
    expect(data).toHaveLength(2)
    expect(data[1].rows[0][1]).toBe('Extra')
    expect(store.entry.sourceType).toBe('Welfare Unit')
    expect(store.status).toBe('saved')
    expect(store.lastSaved).toBe("'Extra'!A3:I4")
  })

  it('writes the Overcore row in the same batch and sets a remark', async () => {
    const store = useOtherStore()
    const api = fakeApi()
    api.values["'RosterLog'!A1:D"].push(baseline('Modernia'))
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSourceType('Welfare Unit')
    Object.assign(store.entry, { sourceInfo: '3.5 Anniv', names: ['Modernia'], copies: '2' })
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data.map((d) => d.range.split('!')[0])).toEqual([`'Extra'`, `'Overcore'`, `'AuditLog'`])
    expect(data[1].rows).toEqual([
      ['2026-11-21', 'Extra', "'Modernia", 'Pilgrim', ''],
      ['2026-11-21', 'Extra', "'Modernia", 'Pilgrim', ''],
    ])
    expect(data[2].rows[0][1]).toBe('Extra')
    expect(store.remark).toMatch(/C8/)
    expect(store.status).toBe('saved')
  })

  it('a failed AllPulls read writes nothing and keeps the entry', async () => {
    const store = useOtherStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setSourceType('Welfare Unit')
    Object.assign(store.entry, { sourceInfo: '3.5 Anniv', names: ['Asuka'], copies: '2' })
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

describe('otherStore isDirty', () => {
  it('tracks unsaved input and clears once the entry is fresh again', () => {
    setActivePinia(createPinia())
    const store = useOtherStore()
    expect(store.isDirty).toBe(false)
    store.entry.notes = 'typed'
    expect(store.isDirty).toBe(true)
    store.entry.notes = ''
    expect(store.isDirty).toBe(false)
  })
})

describe('otherStore discard', () => {
  it('drops the typed entry', () => {
    setActivePinia(createPinia())
    const store = useOtherStore()
    store.entry.notes = 'typed'
    store.discard()
    expect(store.entry.notes).toBe('')
    expect(store.isDirty).toBe(false)
  })
})

// Free Pulls take the rate-up from the live banner, as Event does. The banners tell units apart by id.
describe('otherStore Free Pulls', () => {
  const banner = (resourceId: string, start: string, end: string): Banner => ({
    kind: 'nikke',
    resourceId,
    name: resourceId,
    start,
    end,
  })
  async function loaded(banners = [banner('4', '2026-11-01', '2026-11-10')]) {
    const api = fakeApi()
    api.values[DB] = [
      [...NIKKE_DATABASE_TAB.headers],
      dbRow('5001', 'Modernia', 'Pilgrim', '1'),
      dbRow('5002', 'Asuka', 'ABNORMAL', '2', true),
      dbRow('5003', 'Biscuit', 'TETRA', '3'),
      dbRow('5004', 'Anne', 'MISSILIS', '4', true),
    ]
    const store = useOtherStore()
    await store.load(api, async () => banners)
    store.setDate('2026-11-05')
    store.setSourceType('Free Pulls')
    return { store, api }
  }

  it('fills in the lone live rate-up, from a pool with limited but no Abnormal', async () => {
    const { store } = await loaded()
    expect(store.entry.rateUpName).toBe('Anne')
    expect(store.locked).toBe(true)
    expect(store.rateUpPool.map((n) => n.name)).toEqual(['Anne'])
    store.showAll = true
    // Limited is allowed, Abnormal never.
    expect(store.rateUpPool.map((n) => n.name)).toEqual(['Modernia', 'Biscuit', 'Anne'])
    store.setDate('2026-11-20')
    expect(store.entry.rateUpName).toBe('')
  })

  it('never fills in for other types', async () => {
    const { store } = await loaded()
    store.setSourceType('Welfare Unit')
    store.setDate('2026-11-06')
    expect(store.entry.rateUpName).toBe('')
  })

  it('keeps a hand-picked rate-up when the date moves', async () => {
    const { store } = await loaded()
    store.setRateUpName('Biscuit')
    store.setDate('2026-11-02')
    expect(store.entry.rateUpName).toBe('Biscuit')
  })

  it('offers a limited hit only while it is the rate-up, and drops it after', async () => {
    const { store } = await loaded()
    expect(store.hitPool.map((n) => n.name)).toEqual(['Modernia', 'Biscuit', 'Anne'])
    store.entry.names = ['Anne']
    store.setRateUpName('Biscuit')
    expect(store.entry.names).toEqual([])
    store.setRateUpName('Anne')
    store.entry.names = ['Anne']
    store.setSourceType('Welfare Unit')
    expect(store.entry.names).toEqual([])
  })

  it('writes one row with the hit', async () => {
    const { store, api } = await loaded()
    store.entry.names = ['Anne']
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data[0].rows).toEqual([['2026-11-05', 'Free Pulls', '', "'Anne", '', 1, 1, "'Anne", '']])
    expect(store.autoName).toBe('')
  })
})
