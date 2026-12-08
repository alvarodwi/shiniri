import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useGachaHeatmapStore } from './gachaHeatmapStore'
import { useReportStore } from './reportStore'

import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'

const NOW = new Date('2026-12-02T12:00:00Z')

beforeEach(() => setActivePinia(createPinia()))

describe('gachaHeatmapStore', () => {
  it('loads, then recomputes on a period change without a new read', async () => {
    const api = createMockSheetsApi(MOCK_SHEETS)
    vi.spyOn(api, 'getValues')
    const store = useGachaHeatmapStore()
    await store.show(api, NOW)
    expect(store.state.status).toBe('ready')
    const reads = vi.mocked(api.getValues).mock.calls.length
    useReportStore().period = '2022'
    await store.show(api, NOW)
    expect(store.state.status).toBe('empty')
    expect(vi.mocked(api.getValues).mock.calls.length).toBe(reads)
  })

  it('switches to molds from the cache, with no new read', async () => {
    const api = createMockSheetsApi(MOCK_SHEETS)
    vi.spyOn(api, 'getValues')
    const store = useGachaHeatmapStore()
    await store.show(api, NOW)
    const reads = vi.mocked(api.getValues).mock.calls.length
    store.view = 'molds'
    await store.show(api, NOW)
    expect(['ready', 'empty']).toContain(store.state.status)
    expect(vi.mocked(api.getValues).mock.calls.length).toBe(reads)
  })

  it('reruns when the period changes mid-read', async () => {
    const api = createMockSheetsApi(MOCK_SHEETS)
    const report = useReportStore()
    const get = api.getValues.bind(api)
    let once = true
    vi.spyOn(api, 'getValues').mockImplementation(async (...a) => {
      if (once) {
        once = false
        report.period = '2022'
      }
      return get(...a)
    })
    const store = useGachaHeatmapStore()
    await store.show(api, NOW)
    expect(store.state.status).toBe('empty')
  })

  it('keeps a failed read on error', async () => {
    const api = createMockSheetsApi(MOCK_SHEETS)
    vi.spyOn(api, 'getValues').mockRejectedValue(new Error('boom'))
    const store = useGachaHeatmapStore()
    await store.show(api, NOW)
    expect(store.state).toEqual({ status: 'error', error: 'boom' })
  })
})
