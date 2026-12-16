import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useEventStore } from './eventStore'
import { baseline, overcoreValues } from './overcoreTestData'

import { EVENT_TAB, NIKKE_DATABASE_TAB } from '@/config/sheets'
import type { Banner } from '@/services/banner/banners'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readFake } from '@/services/sheets/testTables'

const DB = "'NikkeDatabase'!A1:L"
const dbRow = (
  code: string,
  name: string,
  manufacturer: string,
  releaseDate = '',
  limited = manufacturer === 'ABNORMAL',
) => [
  code,
  name,
  'SSR',
  manufacturer,
  'Attacker',
  'Step3',
  'Fire',
  'AR',
  '12',
  releaseDate,
  limited ? 'TRUE' : 'FALSE',
  manufacturer === 'Pilgrim' ? 'TRUE' : 'FALSE',
]

function fakeApi() {
  const values: Record<string, string[][]> = {
    "'AuditLog'!A1:D1": [['savedAt', 'form', 'ranges', 'rows']],
    "'AuditLog'!A:A": [['savedAt']],
    ...overcoreValues(),
    "'Event'!A1:I1": [[...EVENT_TAB.headers]],
    "'Event'!A:A": [['date'], ['2026-11-17']],
    [DB]: [
      [...NIKKE_DATABASE_TAB.headers],
      dbRow('5001', 'Biscuit', 'TETRA'),
      dbRow('5002', 'Modernia', 'Pilgrim'),
      dbRow('5003', 'Asuka', 'ABNORMAL'),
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

describe('eventStore', () => {
  it('offers every SSR as a rate-up, whatever the banner type', async () => {
    const store = useEventStore()
    await store.load(fakeApi())
    const pool = () => store.pool.map((n) => n.name)
    expect(pool()).toEqual(['Biscuit', 'Modernia', 'Asuka'])
    store.setRateUpType('Winter Limited')
    expect(pool()).toEqual(['Biscuit', 'Modernia', 'Asuka'])
  })

  it('sets the banner type from the rate-up, and back to Regular when it is cleared', async () => {
    const store = useEventStore()
    await store.load(fakeApi())
    store.setRateUpName('Asuka')
    expect(store.entry.rateUpType).toBe('Collaboration Limited')
    store.setRateUpName('Modernia')
    expect(store.entry.rateUpType).toBe('Pilgrim Limited')
    store.setRateUpName('')
    expect(store.entry.rateUpType).toBe('Regular')
  })

  it('keeps a type set by hand, and the rate-up, until the rate-up changes', async () => {
    const store = useEventStore()
    await store.load(fakeApi())
    store.setRateUpName('Asuka')
    store.setRateUpType('Regular')
    expect(store.entry.rateUpName).toBe('Asuka')
    store.setDate('2026-11-20')
    expect(store.entry.rateUpType).toBe('Regular')
    store.setRateUpName('Biscuit')
    store.setRateUpName('Asuka')
    expect(store.entry.rateUpType).toBe('Collaboration Limited')
  })

  it('cannot save before NikkeDatabase loads or with an invalid entry', async () => {
    const store = useEventStore()
    store.entry.rateUpType = 'Regular'
    store.entry.tix = '1'
    store.entry.gems = '0'
    expect(store.canSave).toBe(false) // not loaded yet
    await store.load(fakeApi())
    expect(store.canSave).toBe(true)
    store.entry.rateUpType = ''
    expect(store.canSave).toBe(false)
  })

  it('writes one row with an audit row, then resets', async () => {
    const store = useEventStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setRateUpType('Regular')
    store.entry.rateUpName = 'Biscuit'
    store.entry.gems = '600'
    store.entry.tix = '0'
    store.add('Biscuit')
    store.entry.notes = 'first pity'
    await store.save(api)
    expect(api.batchUpdateValues).toHaveBeenCalledTimes(1)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data[0]).toEqual({
      range: "'Event'!A3:I3",
      rows: [['2026-11-21', "'Biscuit", 'Regular', 600, 0, 2, 1, "'Biscuit", "'first pity"]],
    })
    expect(data[1].rows[0][1]).toBe('Event')
    expect(store.entry.names).toEqual([])
    expect(store.entry.rateUpType).toBe('Regular')
    expect(store.status).toBe('saved')
    expect(store.lastSaved).toBe("'Event'!A3:I3")
  })

  it('writes the Overcore row in the same batch and sets a remark', async () => {
    const store = useEventStore()
    const api = fakeApi()
    api.values["'RosterLog'!A1:D"].push(baseline('Biscuit'))
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setRateUpType('Regular')
    store.entry.rateUpName = 'Biscuit'
    store.entry.gems = '600'
    store.entry.tix = '0'
    store.add('Biscuit')
    await store.save(api)
    const [, data] = api.batchUpdateValues.mock.calls[0]
    expect(data.map((d) => d.range.split('!')[0])).toEqual([`'Event'`, `'Overcore'`, `'AuditLog'`])
    expect(data[1].rows).toEqual([['2026-11-21', 'Event', "'Biscuit", 'Tetra', '']])
    expect(store.remark).toMatch(/C8/)
    expect(store.status).toBe('saved')
  })

  it('a failed AllPulls read writes nothing and keeps the entry', async () => {
    const store = useEventStore()
    const api = fakeApi()
    await store.load(api)
    store.entry.date = '2026-11-21'
    store.setRateUpType('Regular')
    store.entry.rateUpName = 'Biscuit'
    store.entry.gems = '600'
    store.entry.tix = '0'
    store.add('Biscuit')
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

describe('eventStore isDirty', () => {
  it('tracks unsaved input and clears once the entry is fresh again', () => {
    setActivePinia(createPinia())
    const store = useEventStore()
    expect(store.isDirty).toBe(false)
    store.entry.notes = 'typed'
    expect(store.isDirty).toBe(true)
    store.entry.notes = ''
    expect(store.isDirty).toBe(false)
  })
})

describe('eventStore discard', () => {
  it('drops the typed entry', () => {
    setActivePinia(createPinia())
    const store = useEventStore()
    store.entry.notes = 'typed'
    store.discard()
    expect(store.entry.notes).toBe('')
    expect(store.isDirty).toBe(false)
  })

  describe('SSR list', () => {
    // Seasonal limited units, one per rule: season, Pilgrim, and a release in the entry's own year.
    async function seasonal() {
      const api = fakeApi()
      api.values[DB].push(
        dbRow('5004', 'Anne', 'MISSILIS', '2022-12-15', true),
        dbRow('5005', 'Marciana', 'ELYSION', '2025-07-09', true),
        dbRow('5006', 'Brid', 'ELYSION', '2026-12-11', true),
        [...dbRow('5007', 'Dorothy S', 'Pilgrim', '2025-07-17', true)],
      )
      const store = useEventStore()
      await store.load(api)
      store.setDate('2026-12-20')
      return store
    }
    const list = (store: ReturnType<typeof useEventStore>) => store.listPool.map((n) => n.name)
    const plain = ['Biscuit', 'Modernia']

    it.each([
      ['Regular', []],
      ['Pilgrim Limited', []],
      ['Collaboration Limited', []],
      ['Winter Limited', ['Anne']],
      ['Summer Limited', ['Marciana']],
      ['Summer Pilgrim Limited', ['Dorothy S']],
    ])('adds the earlier-year units of a %s banner', async (type, old) => {
      const store = await seasonal()
      store.setRateUpType(type)
      expect(list(store)).toEqual([...plain, ...old])
    })

    it('offers the chosen rate-up, and no other limited unit', async () => {
      const store = await seasonal()
      store.setRateUpType('Collaboration Limited')
      store.setRateUpName('Asuka')
      expect(list(store)).toEqual(['Biscuit', 'Modernia', 'Asuka'])
      store.setRateUpName('Brid') // a December limited: Winter Limited, so old winter units too
      expect(list(store)).toEqual(['Biscuit', 'Modernia', 'Anne', 'Brid'])
    })

    it('drops picks that the new rate-up, banner type or date no longer allows', async () => {
      const store = await seasonal()
      store.setRateUpName('Brid')
      for (const n of ['Brid', 'Anne', 'Biscuit']) store.add(n)
      store.setRateUpName('') // back to Regular: no old winter units either
      expect(store.entry.names).toEqual(['Biscuit'])
      store.setRateUpType('Winter Limited')
      store.add('Anne')
      store.setDate('2022-12-20')
      expect(store.entry.names).toEqual(['Biscuit'])
      store.setDate('2026-12-20')
      store.add('Anne')
      store.setRateUpType('Summer Limited')
      expect(store.entry.names).toEqual(['Biscuit'])
    })

    it('keeps picks while the date is half typed', async () => {
      const store = await seasonal()
      store.setRateUpType('Winter Limited')
      store.add('Anne')
      store.setDate('')
      store.setDate('0002-12-20')
      expect(store.entry.names).toEqual(['Anne'])
    })
  })
})

// dbRow gives the resource id '12' to every row, so the banners tell the units apart by name.
describe('eventStore banner lock', () => {
  const nikkeRows = (api: ReturnType<typeof fakeApi>) => {
    api.values[DB] = [
      [...NIKKE_DATABASE_TAB.headers],
      ...[
        ['5001', 'Biscuit', 'TETRA', '1'],
        ['5002', 'Modernia', 'Pilgrim', '2'],
        ['5003', 'Asuka', 'ABNORMAL', '3'],
      ].map(([code, name, corp, id]) => {
        const row = dbRow(code, name, corp)
        row[8] = id
        return row
      }),
    ]
    return api
  }
  const banner = (resourceId: string, start: string, end: string): Banner => ({
    kind: 'nikke',
    resourceId,
    name: resourceId,
    start,
    end,
  })
  const BANNERS = [banner('1', '2026-11-01', '2026-11-10'), banner('2', '2026-11-05', '2026-11-20')]
  async function loaded(banners = BANNERS) {
    const store = useEventStore()
    await store.load(nikkeRows(fakeApi()), async () => banners)
    return store
  }
  const pool = (s: Awaited<ReturnType<typeof loaded>>) => s.pool.map((n) => n.name)

  it('narrows the picker to the banners live on the date, and shows all on request', async () => {
    const store = await loaded()
    store.setDate('2026-11-07')
    expect(pool(store)).toEqual(['Biscuit', 'Modernia'])
    store.setDate('2026-11-15')
    expect(pool(store)).toEqual(['Modernia'])
    store.showAll = true
    expect(pool(store)).toEqual(['Biscuit', 'Modernia', 'Asuka'])
  })

  it('shows everything when no banner is live or the file is missing', async () => {
    const store = await loaded()
    store.setDate('2026-12-25')
    expect(pool(store)).toEqual(['Biscuit', 'Modernia', 'Asuka'])
    expect(store.locked).toBe(false)
    const none = await loaded([])
    expect(pool(none)).toEqual(['Biscuit', 'Modernia', 'Asuka'])
  })

  it('fills in a lone live rate-up without making the form dirty, and follows the date', async () => {
    const store = await loaded()
    store.setDate('2026-11-15')
    expect(store.entry.rateUpName).toBe('Modernia')
    expect(store.entry.rateUpType).toBe('Pilgrim Limited')
    expect(store.isDirty).toBe(false)
    store.setDate('2026-11-07') // two live: nothing to pick for the user
    expect(store.entry.rateUpName).toBe('')
    expect(store.entry.rateUpType).toBe('Regular')
    store.setDate('2026-11-02')
    expect(store.entry.rateUpName).toBe('Biscuit')
  })

  it('never overwrites a hand-picked rate-up, and keeps it in the picker', async () => {
    const store = await loaded()
    store.setDate('2026-11-15')
    store.setRateUpName('Biscuit')
    store.setDate('2026-11-02')
    expect(store.entry.rateUpName).toBe('Biscuit')
    store.setDate('2026-11-15')
    expect(store.entry.rateUpName).toBe('Biscuit')
    expect(pool(store)).toEqual(['Biscuit', 'Modernia'])
    expect(store.isDirty).toBe(true)
  })

  it('treats a pick of the filled-in unit as a hand pick', async () => {
    const store = await loaded()
    store.setDate('2026-11-15')
    store.setRateUpName('Modernia')
    expect(store.isDirty).toBe(true)
    store.setDate('2026-11-02')
    expect(store.entry.rateUpName).toBe('Modernia')
  })

  it('locks to an Abnormal live banner and fills it in as a collaboration', async () => {
    const store = await loaded([banner('3', '2026-11-01', '2026-11-30')])
    store.setDate('2026-11-15')
    expect(store.locked).toBe(true)
    expect(pool(store)).toEqual(['Asuka'])
    expect(store.entry.rateUpName).toBe('Asuka')
    expect(store.entry.rateUpType).toBe('Collaboration Limited')
    expect(store.isDirty).toBe(false)
  })

  it('keeps a hand-set type while the date stays on the same banner', async () => {
    const store = await loaded()
    store.setDate('2026-11-15')
    store.setRateUpType('Regular')
    store.setDate('2026-11-18')
    expect(store.entry.rateUpType).toBe('Regular')
  })
})
