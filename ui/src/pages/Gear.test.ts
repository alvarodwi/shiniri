import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp, nextTick } from 'vue'

import Gear from './Gear.vue'

import { useGearStore } from '@/stores/gearStore'

describe('Gear page', () => {
  beforeEach(() => {
    HTMLElement.prototype.scrollIntoView = () => {}
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia
  })

  it('folds a finished card, opens the next one and counts progress', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useGearStore()
    store.setCount(2)
    const el = document.createElement('div')
    createApp(Gear).use(pinia).mount(el)
    const first = () => el.querySelector('#gear-card-0')!
    expect(first().textContent).not.toContain('Pick the')

    for (const label of ['Item 1 Gear slot', 'Item 1 Gear manufacturer', 'Item 1 Gear class']) {
      el.querySelector<HTMLElement>(`[aria-label="${label}"] button`)!.click()
      await nextTick()
    }
    expect(first().querySelector('[aria-label^="Edit Item 1"]')).not.toBeNull()
    expect(el.textContent).toContain('1 of 2 ready. Finish item 2 ›')

    first().querySelector<HTMLElement>('[aria-label^="Edit Item 1"]')!.click()
    await nextTick()
    expect(first().querySelector('[aria-label^="Edit Item 1"]')).toBeNull()
  })
})
