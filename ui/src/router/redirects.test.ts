import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { NOT_FOUND, REDIRECTS } from './redirects'

const stub = { render: () => null }
const targets = [
  '/journal/anomaly',
  '/journal/gear',
  '/journal/outpost',
  '/journal/raid',
  '/gacha/pulls',
  '/gacha/spending',
  '/gacha/costumes',
  '/info/news',
  '/info/log',
  '/stats/random',
  '/stats/recap',
  '/stats/heatmap',
]
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    ...Object.entries(REDIRECTS).map(([path, redirect]) => ({ path, redirect })),
    ...targets.map((path) => ({ path, component: stub })),
    NOT_FOUND,
  ],
})
const land = async (from: string) => {
  await router.push(from)
  return router.currentRoute.value.fullPath
}

describe('REDIRECTS', () => {
  it('keeps the old Log path and sends /info to News', async () => {
    expect(await land('/log')).toBe('/info/log')
    expect(await land('/info')).toBe('/info/news')
  })
  it('sends the root to Anomaly', async () => {
    expect(await land('/')).toBe('/journal/anomaly')
  })
  it('moves the old flat paths', async () => {
    expect(await land('/anomaly')).toBe('/journal/anomaly')
    expect(await land('/gear')).toBe('/journal/gear')
    expect(await land('/level')).toBe('/journal/outpost?tab=level')
    expect(await land('/solo-raid')).toBe('/journal/raid?view=solo')
    expect(await land('/journal/solo-raid')).toBe('/journal/raid?view=solo')
    expect(await land('/spending')).toBe('/gacha/spending')
    expect(await land('/costumes')).toBe('/gacha/costumes')
  })
  it('sends every old form path to Pulls with its own form', async () => {
    for (const p of ['social', 'event', 'ordinary', 'mold', 'exchange', 'extra'])
      expect(await land(`/${p}`)).toBe(`/gacha/pulls?form=${p}`)
  })
  it('sends the old Facts page to Random', async () => {
    expect(await land('/facts')).toBe('/stats/random')
    expect(await land('/journal/recap')).toBe('/stats/recap')
    expect(await land('/gacha/recap')).toBe('/stats/recap')
    expect(await land('/stats/gacha-heatmap')).toBe('/stats/heatmap')
  })
  it('sends the old Level page to the Level tab on Outpost', async () => {
    expect(await land('/journal/level')).toBe('/journal/outpost?tab=level')
  })
  it('sends the removed Special page to Anomaly', async () => {
    expect(await land('/special')).toBe('/journal/anomaly')
  })
})

describe('NOT_FOUND', () => {
  it('sends an unknown path to the default page', async () => {
    await router.push('/nope/at/all')
    expect(router.currentRoute.value.fullPath).toBe('/journal/anomaly')
  })
})
