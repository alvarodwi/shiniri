import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'

import { useBannersStore } from './bannersStore'

import { asked, refuse, serve } from '@/testing/server'

const RAPI = {
  kind: 'nikke',
  resourceId: '10',
  name: 'Rapi',
  start: '2026-12-10',
  end: '2026-12-30',
}

it('reads the banners again on each visit, but not while a read is on its way, and keeps them when one fails', async () => {
  setActivePinia(createPinia())
  serve('/banners.json', [RAPI])
  const store = useBannersStore()
  await Promise.all([store.load(), store.load()])
  expect(store.banners).toEqual([RAPI])
  expect(asked('/banners.json')).toBe(1)

  refuse('/banners.json', 404)
  await store.load()
  expect(store.error).toBe('banners.json: 404')
  expect(store.banners).toEqual([RAPI])
})
