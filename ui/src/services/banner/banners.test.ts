import { describe, expect, it } from 'vitest'

import { bannerTag, comingUp, liveOn, readBanners } from './banners'
import type { Banner } from './banners'

const b = (resourceId: string, start: string, end: string): Banner => ({
  kind: 'nikke',
  resourceId,
  name: resourceId,
  start,
  end,
})
const all = [
  b('19', '2026-10-29', '2026-11-18'),
  b('472', '2026-11-05', '2026-11-25'),
  b('530', '2026-11-19', '2026-12-02'),
]

describe('liveOn', () => {
  it('counts both ends and lets banners overlap', () => {
    expect(liveOn(all, '2026-11-19').map((x) => x.resourceId)).toEqual(['472', '530'])
    expect(liveOn(all, '2026-11-18').map((x) => x.resourceId)).toEqual(['19', '472'])
    expect(liveOn(all, '2026-12-02').map((x) => x.resourceId)).toEqual(['530'])
  })
  it('skips gaps and a half-typed date', () => {
    expect(liveOn(all, '2026-12-03')).toEqual([])
    expect(liveOn(all, '')).toEqual([])
    expect(liveOn(all, '0002-01-01')).toEqual([])
  })
})

describe('comingUp', () => {
  const later = [...all, b('600', '2026-12-03', '2026-12-16'), b('601', '2026-12-10', '2026-12-23')]
  it('drops past banners, puts running ones first, then by start', () => {
    expect(comingUp(later, '2026-12-02').map((x) => x.resourceId)).toEqual(['530', '600', '601'])
  })
  it('is empty when nothing is running or announced', () => {
    expect(comingUp(all, '2026-12-03')).toEqual([])
  })
})

describe('bannerTag', () => {
  it('says the days left or the days until it starts', () => {
    expect(bannerTag(b('1', '2026-12-02', '2026-12-09'), '2026-12-02')).toBe('ends in 7 days')
    expect(bannerTag(b('1', '2026-12-02', '2026-12-09'), '2026-12-08')).toBe('ends tomorrow')
    expect(bannerTag(b('1', '2026-12-02', '2026-12-09'), '2026-12-09')).toBe('last day today')
    expect(bannerTag(b('1', '2026-12-03', '2026-12-09'), '2026-12-02')).toBe('starts tomorrow')
    expect(bannerTag(b('1', '2026-12-10', '2026-12-16'), '2026-12-02')).toBe('starts in 8 days')
  })
})

describe('readBanners', () => {
  const answer = (init: Partial<Response> & { json?: () => Promise<unknown> }) =>
    (async () => init as Response) as typeof fetch
  it('returns the file', async () => {
    expect(await readBanners(answer({ ok: true, json: async () => all }))).toEqual(all)
  })
  it('is empty when the file is missing, broken or not a list', async () => {
    expect(await readBanners(answer({ ok: false }))).toEqual([])
    expect(await readBanners(answer({ ok: true, json: async () => ({}) }))).toEqual([])
    expect(
      await readBanners((async () => {
        throw new Error('offline')
      }) as typeof fetch),
    ).toEqual([])
  })
})
