import { beforeEach, describe, expect, it } from 'vitest'
import { createApp, nextTick } from 'vue'

import DataPage from './DataPage.vue'

import { cachedSheetsApi, readCache, useSheetsApi } from '@/stores/authStore'

const flushPromises = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r))
  await nextTick()
}
function mount(c: typeof DataPage) {
  const el = document.createElement('div')
  createApp(c).mount(el)
  return {
    text: () => el.textContent ?? '',
    get: (sel: string) => ({
      trigger: async () => (el.querySelector<HTMLElement>(sel)!.click(), undefined),
    }),
  }
}

describe('Data page', () => {
  beforeEach(async () => {
    useSheetsApi({
      getValues: async () => [['x']],
      batchUpdateValues: async () => ({ updatedRanges: [] }),
      ensureRows: async () => {},
    })
    await readCache.clear()
  })

  it('shows the empty state', async () => {
    const w = mount(DataPage)
    await flushPromises()
    expect(w.text()).toContain('Nothing cached')
  })

  it('lists tabs, refreshes one, then all', async () => {
    await cachedSheetsApi.getValues('s', "'Profile'!A:A")
    await cachedSheetsApi.getValues('s', "'AllPulls'!A:A")
    const w = mount(DataPage)
    await flushPromises()
    expect(w.text()).toContain('Profile')
    expect(w.text()).toContain('6 h')
    await w.get('[aria-label="Refresh Profile"]').trigger()
    await flushPromises()
    expect(w.text()).not.toContain('Profile')
    expect(w.text()).toContain('AllPulls')
    await w.get('button.btn-tape').trigger()
    await flushPromises()
    expect(w.text()).toContain('Nothing cached')
  })
})
