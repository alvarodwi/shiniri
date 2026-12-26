import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useReportStore } from './reportStore'

import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'

const NOW = new Date('2026-12-02T12:00:00Z')
const spy = () => {
  const api = createMockSheetsApi(MOCK_SHEETS)
  vi.spyOn(api, 'getValues')
  return api
}

beforeEach(() => setActivePinia(createPinia()))

describe('reportStore', () => {
  it('defaults to the current game year and reads nothing until a group is shown', () => {
    const store = useReportStore()
    expect(store.period).toBe('2026')
    expect(store.groups).toEqual({})
  })

  it('loads a group once, however often it is shown', async () => {
    const store = useReportStore()
    const api = spy()
    await store.show('pulls', api, NOW)
    expect(store.groups.pulls.status).toBe('ready')
    const reads = vi.mocked(api.getValues).mock.calls.length
    await store.show('pulls', api, NOW)
    expect(vi.mocked(api.getValues).mock.calls.length).toBe(reads)
  })

  it('recomputes only loaded groups on a period change', async () => {
    const store = useReportStore()
    const api = spy()
    await store.show('anomaly', api, NOW)
    await store.setPeriod('2022', api, NOW)
    expect(store.period).toBe('2022')
    expect(store.groups.anomaly.status).toBe('empty')
    expect(store.groups.pulls).toBeUndefined()
  })

  it('drops the old figures at once when the period changes', async () => {
    const store = useReportStore()
    const api = spy()
    await store.show('anomaly', api, NOW)
    const done = store.setPeriod('2022', api, NOW)
    expect(store.groups.anomaly.status).toBe('loading')
    await done
    expect(store.groups.anomaly.status).toBe('empty')
  })

  it('keeps a failed group on error and loads it again on Retry', async () => {
    const store = useReportStore()
    const api = spy()
    vi.mocked(api.getValues).mockRejectedValueOnce(new Error('boom'))
    await store.show('special', api, NOW)
    expect(store.groups.special).toMatchObject({ status: 'error', error: 'boom' })
    await store.show('special', api, NOW)
    expect(store.groups.special.status).not.toBe('error')
  })
})

describe('reportStore load rate', () => {
  it('reads one group at a time, however many are shown at once', async () => {
    const store = useReportStore()
    const api = createMockSheetsApi(MOCK_SHEETS)
    let live = 0
    let peak = 0
    const get = api.batchGetValues!.bind(api)
    api.batchGetValues = async (...args) => {
      live++
      peak = Math.max(peak, live)
      try {
        return await get(...args)
      } finally {
        live--
      }
    }
    await Promise.all(['hero', 'pulls', 'spending', 'roster'].map((id) => store.show(id, api, NOW)))
    expect(Object.values(store.groups).every((g) => g.status !== 'loading')).toBe(true)
    expect(peak).toBe(1)
  })
})
