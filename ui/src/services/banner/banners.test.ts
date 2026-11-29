import { describe, expect, it } from 'vitest'

import { liveOn, readBanners } from './banners'
import type { Banner } from './banners'

const b = (
  resourceId: string,
  start: string,
  end: string,
  kind: Banner['kind'] = 'nikke',
): Banner => ({
  kind,
  resourceId,
  name: resourceId,
  start,
  end,
})
const all = [
  b('19', '2026-10-29', '2026-11-18'),
  b('472', '2026-11-05', '2026-11-25'),
  b('530', '2026-11-19', '2026-12-02'),
  b('330', '2026-11-19', '2026-12-02', 'costume'),
]

describe('liveOn', () => {
  it('counts both ends and lets banners overlap', () => {
    expect(liveOn(all, '2026-11-19').map((x) => x.resourceId)).toEqual(['472', '530'])
    expect(liveOn(all, '2026-11-18').map((x) => x.resourceId)).toEqual(['19', '472'])
    expect(liveOn(all, '2026-12-02').map((x) => x.resourceId)).toEqual(['530'])
  })
  it('skips costume reruns and gaps, and a half-typed date', () => {
    expect(liveOn(all, '2026-12-03')).toEqual([])
    expect(liveOn(all, '')).toEqual([])
    expect(liveOn(all, '0002-01-01')).toEqual([])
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
