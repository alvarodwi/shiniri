import { describe, expect, it } from 'vitest'

import { buildHeatmap, cellTone, weekdayOf } from './heatmap'

import type { Columns } from '@/services/stats/facts'
import { ANY_PERIOD } from '@/services/stats/ranges'

const TODAY = '2026-12-08'
const tab = (rows: [unknown, unknown, unknown][]) => ({
  date: rows.map((r) => r[0]),
  pulls: rows.map((r) => r[1]),
  totalSsr: rows.map((r) => r[2]),
})
type Rows = [unknown, unknown, unknown][]
const cols = (social: Rows = [], event: Rows = [], ordinary: Rows = []): Columns => ({
  Social: tab(social),
  Event: tab(event),
  Ordinary: tab(ordinary),
})
const build = (c: Columns, range = ANY_PERIOD) => buildHeatmap(c, range, TODAY)

describe('buildHeatmap filter', () => {
  it('keeps one source tab', () => {
    const c = cols([['2026-12-03', 10, 1]], [['2026-12-03', 20, 2]], [['2026-12-03', 30, 3]])
    const only = (f: string) => buildHeatmap(c, ANY_PERIOD, TODAY, 'pulls', f).overall.pulls
    expect([only('all'), only('social'), only('event'), only('ordinary')]).toEqual([60, 10, 20, 30])
  })
})

describe('buildHeatmap', () => {
  it('sums the three tabs per game day', () => {
    const h = build(cols([['2026-12-03', 10, 1]], [['2026-12-03', 20, 2]], [['2026-12-03', 30, 3]]))
    expect(h.days).toEqual([{ day: '2026-12-03', pulls: 60, ssr: 6 }])
    expect(h.overall).toEqual({ pulls: 60, ssr: 6, rate: 0.1 })
  })

  it('places a WIB timestamp on its game day across the 03:00 reset', () => {
    const h = build(
      cols([
        ['2026-12-04 02:59', 5, 1],
        ['2026-12-04 03:00', 7, 0],
      ]),
    )
    expect(h.days).toEqual([
      { day: '2026-12-03', pulls: 5, ssr: 1 },
      { day: '2026-12-04', pulls: 7, ssr: 0 },
    ])
  })

  it('takes the weekday from the game day string, not the device clock', () => {
    expect(weekdayOf('2026-12-07')).toBe(0)
    expect(weekdayOf('2026-12-03')).toBe(3)
    expect(weekdayOf('2026-12-06')).toBe(6)
  })

  it('weekday totals add up to the overall', () => {
    const h = build(
      cols([
        ['2026-12-03', 10, 1],
        ['2026-12-04', 20, 3],
        ['2026-12-06', 5, 0],
      ]),
    )
    expect(h.weekdays.reduce((n, w) => n + w.pulls, 0)).toBe(h.overall.pulls)
    expect(h.weekdays.reduce((n, w) => n + w.ssr, 0)).toBe(h.overall.ssr)
    expect(h.weekdays[3]!.pulls).toBe(10)
    expect(h.weekdays[3]!.diff).toBeCloseTo(0.1 - 4 / 35)
  })

  it('lays out Monday-first weeks with blank leading and trailing cells', () => {
    const [g] = buildHeatmap(cols([['2026-12-03', 10, 1]]), ANY_PERIOD, '2026-12-31').grids
    expect(g!.year).toBe('2026')
    // 1 Jan 2026 is a Thursday: three blanks, then Jan 1.
    expect(g!.weeks[0]!.slice(0, 4).map((c) => c?.day ?? null)).toEqual([
      null,
      null,
      null,
      '2026-01-01',
    ])
    // 31 Dec 2026 is a Thursday: three blanks after it.
    const last = g!.weeks.at(-1)!
    expect(last.map((c) => c?.day ?? null)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ])
    expect(g!.weeks.flat().filter(Boolean)).toHaveLength(365)
    expect(g!.months[0]).toEqual({ label: 'Jan', week: 0 })
    expect(g!.months[11]!.week).toBe(48)
  })

  it('leaves the days after today blank', () => {
    const [g] = build(cols([['2026-12-03', 10, 1]])).grids
    const days = g!.weeks.flat().filter(Boolean)
    expect(days.at(-1)!.day).toBe(TODAY)
    expect(days).toHaveLength(342)
  })

  it('has 366 days in a leap year', () => {
    const [g] = build(cols([['2024-03-01', 10, 1]])).grids
    expect(g!.weeks.flat().filter(Boolean)).toHaveLength(366)
  })

  it('stacks years newest first under All time and keeps one under a year', () => {
    const c = cols([
      ['2024-03-01', 10, 1],
      ['2026-03-01', 10, 1],
      ['2025-03-01', 10, 1],
    ])
    expect(build(c).grids.map((g) => g.year)).toEqual(['2026', '2025', '2024'])
    expect(build(c, 'in 2025').grids.map((g) => g.year)).toEqual(['2025'])
  })

  describe('best', () => {
    it('is null while no weekday has enough pulls', () => {
      expect(build(cols([['2026-12-03', 99, 50]])).best).toBeNull()
    })
    it('ignores a thin leader', () => {
      const h = build(
        cols([
          ['2026-12-03', 100, 5],
          ['2026-12-02', 100, 1],
          ['2026-12-04', 10, 2],
        ]),
      )
      expect(h.best).toEqual([3])
    })
    it('is null with only one weekday past the cutoff', () => {
      expect(build(cols([['2026-12-03', 100, 5]])).best).toBeNull()
    })
    it('is null when no weekday beats the overall rate', () => {
      // The thin Friday lifts the overall rate above both full weekdays.
      const h = build(
        cols([
          ['2026-12-03', 100, 1],
          ['2026-12-02', 100, 1],
          ['2026-12-04', 10, 5],
        ]),
      )
      expect(h.best).toBeNull()
    })
    it('lists a tie, earliest first', () => {
      const h = build(
        cols([
          ['2026-12-04', 100, 3],
          ['2026-12-03', 200, 6],
          ['2026-12-02', 100, 1],
        ]),
      )
      expect(h.best).toEqual([3, 4])
    })
    it('is null with no pulls at all', () => {
      expect(build(cols()).best).toBeNull()
    })
  })

  it('skips blank, text and unplaceable cells', () => {
    const h = build(
      cols([
        ['2026-12-03', '', 1],
        ['2026-12-03', 'abc', 'x'],
        ['not a date', 10, 1],
        ['', 10, 1],
        ['2026-12-04', 10, 1],
      ]),
    )
    expect(h.days).toEqual([{ day: '2026-12-04', pulls: 10, ssr: 1 }])
  })

  it('is empty when the period has no pulls', () => {
    const h = build(cols([['2025-12-03', 10, 1]]), 'in 2026')
    expect(h.days).toEqual([])
    expect(h.overall).toEqual({ pulls: 0, ssr: 0, rate: null })
    expect(h.grids).toEqual([])
    expect(h.weekdays.every((w) => w.diff === null)).toBe(true)
  })
})

describe('cellTone', () => {
  const day = (pulls: number, ssr: number) => ({ day: '2026-12-03', pulls, ssr })
  it('colours by better or worse than overall, strength by pulls', () => {
    expect(cellTone(day(50, 5), 0.05)).toEqual({ hue: 'better', strength: 0.5 })
    expect(cellTone(day(300, 3), 0.05)).toEqual({ hue: 'worse', strength: 1 })
    expect(cellTone(day(100, 5), 0.05)).toEqual({ hue: 'even', strength: 1 })
  })
  it('has no tone for an empty day, a blank cell or no overall rate', () => {
    expect(cellTone(day(0, 0), 0.05)).toBeNull()
    expect(cellTone(null, 0.05)).toBeNull()
    expect(cellTone(day(10, 1), null)).toBeNull()
  })
})

describe('molds view', () => {
  const molds = (rows: [unknown, unknown, unknown, unknown][]): Columns => ({
    Mold: {
      date: rows.map((r) => r[0]),
      moldType: rows.map((r) => r[1]),
      pulls: rows.map((r) => r[2]),
      totalSsr: rows.map((r) => r[3]),
    },
  })
  const build = (c: Columns, range = ANY_PERIOD) => buildHeatmap(c, range, TODAY, 'molds')

  it('sums plain molds per day with the SSR the odds give', () => {
    const h = build(
      molds([
        ['2026-12-03', 'Purple Mold', 10, 3],
        ['2026-12-03', 'HQ Mold', 10, 5],
        ['2026-12-03', 'Tetra Mold', 10, 5],
      ]),
    )
    expect(h.days).toHaveLength(1)
    expect(h.days[0]).toMatchObject({ day: '2026-12-03', pulls: 30, ssr: 13 })
    expect(h.days[0]!.expected).toBeCloseTo(2.1 + 6.1 + 5)
    expect(h.overall.expected).toBeCloseTo(13.2)
  })

  it('leaves out Perfect molds, unknown types and a day that has only those', () => {
    const h = build(
      molds([
        ['2026-12-03', 'HQ Perfect Mold', 10, 10],
        ['2026-12-04', 'Mystery Mold', 10, 1],
        ['2026-12-05', 'constructor', 10, 1],
        ['2026-12-06', 'Purple Mold', 10, 2],
      ]),
    )
    expect(h.days.map((d) => d.day)).toEqual(['2026-12-06'])
  })

  it('counts blank cells as 0 and places a game day across the 03:00 reset', () => {
    const h = build(
      molds([
        ['2026-12-04 02:59', 'Purple Mold', '', 'x'],
        ['2026-12-04 02:59', 'Purple Mold', 10, 2],
        ['2026-12-04 03:00', 'Purple Mold', 10, 2],
      ]),
    )
    expect(h.days.map((d) => [d.day, d.pulls])).toEqual([
      ['2026-12-03', 10],
      ['2026-12-04', 10],
    ])
  })

  it('names the best weekday by SSR over the odds, once it has 30 opens', () => {
    const thin = build(molds([['2026-12-03', 'Purple Mold', 29, 29]]))
    expect(thin.best).toBeNull()
    const h = build(
      molds([
        ['2026-12-03', 'Purple Mold', 30, 20],
        ['2026-12-04', 'HQ Mold', 30, 20],
        ['2026-12-02', 'Purple Mold', 30, 20],
      ]),
    )
    // Thu and Wed are on Purple (6.3 expected), Fri on HQ (18.3 expected): Fri trails.
    expect(h.best).toEqual([2, 3])
    expect(h.weekdays[4]!.diff).toBeCloseTo((20 - 18.3) / 30)
  })

  it('names no weekday when every full one trails the odds', () => {
    const h = build(
      molds([
        ['2026-12-03', 'HQ Mold', 30, 10],
        ['2026-12-04', 'HQ Mold', 30, 10],
      ]),
    )
    expect(h.best).toBeNull()
  })

  it('tones by SSR against the cell odds, full colour at 10 opens', () => {
    const d = (ssr: number, expected: number) => ({ day: '2026-12-03', pulls: 10, ssr, expected })
    expect(cellTone(d(5, 2.1), null, 10)).toEqual({ hue: 'better', strength: 1 })
    expect(cellTone(d(1, 2.1), null, 10)).toEqual({ hue: 'worse', strength: 1 })
    expect(cellTone({ ...d(2, 2), pulls: 5 }, null, 10)).toEqual({ hue: 'even', strength: 0.5 })
  })
})

describe('buildHeatmap mold filter', () => {
  const c = {
    Mold: {
      date: ['2026-12-03', '2026-12-03', '2026-12-03', '2026-12-03', '2026-12-03'],
      moldType: ['HQ Mold', 'Yellow Mold', 'Purple Mold', 'Tetra Mold', 'HQ Perfect Mold'],
      pulls: [1, 2, 4, 8, 16],
      totalSsr: [0, 0, 0, 0, 0],
    },
  } as unknown as Columns
  const opens = (f: string) => buildHeatmap(c, ANY_PERIOD, TODAY, 'molds', f).overall.pulls
  it('groups HQ with the retired Yellow, Purple, and the manufacturer molds', () => {
    expect([opens('all'), opens('hq'), opens('purple'), opens('manufacturer')]).toEqual([
      15, 3, 4, 8,
    ])
  })
})
