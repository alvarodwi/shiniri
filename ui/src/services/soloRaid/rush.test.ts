import { describe, expect, it } from 'vitest'

import {
  bestSeason,
  frameTier,
  recordMonth,
  rushYear,
  rushTotal,
  rushYears,
  unreadableSeasons,
} from './rush'
import type { SoloRecord } from './soloRaidRows'

const rec = (season: number, date: string): SoloRecord => ({
  season,
  date,
  boss: '',
  weakness: '',
  damage: '',
  rank: '',
  notes: '',
})

describe('rushYears', () => {
  it('groups seasons by attempt year from 2026 on, oldest first inside a year', () => {
    const years = rushYears([
      rec(30, '2025-12-10'),
      rec(44, '2026-10-15'),
      rec(43, '2026-09-12'),
      rec(56, '2027-01-14'),
      rec(57, ''),
    ])
    expect([...years.keys()]).toEqual([2026, 2027])
    expect(years.get(2026)!.map((r) => r.season)).toEqual([43, 44])
    expect(years.get(2027)!.map((r) => r.season)).toEqual([56])
  })

  it('reads the month-formatted cells the real sheet shows', () => {
    const years = rushYears([rec(43, 'November 2026'), rec(30, 'December 2025')])
    expect([...years.keys()]).toEqual([2026])
    expect(years.get(2026)!.map((r) => r.season)).toEqual([43])
  })

  it('is empty with nothing from 2026 on', () => {
    expect(rushYears([rec(30, '2025-12-10')]).size).toBe(0)
  })
})

describe('rushYear', () => {
  const ranked = (season: number, date: string, rank: string) => ({ ...rec(season, date), rank })

  it('opens on the latest year with a ranked season, else the latest year', () => {
    const jan = rushYears([ranked(44, '2026-11-02', '#12'), ranked(56, '2027-01-14', '')])
    expect(rushYear(jan)).toBe(2026)
    const feb = rushYears([ranked(44, '2026-11-02', '#12'), ranked(56, '2027-01-14', '4%')])
    expect(rushYear(feb)).toBe(2027)
    expect(rushYear(rushYears([rec(56, '2027-01-14')]))).toBe(2027)
    expect(rushYear(new Map())).toBeNull()
  })
})

describe('unreadableSeasons', () => {
  it('names the seasons whose month cannot be read', () => {
    expect(unreadableSeasons([rec(43, 'November 2026'), rec(44, '2026-9'), rec(45, '')])).toEqual([
      44, 45,
    ])
  })
})

describe('recordMonth', () => {
  it('reads an ISO day or a month-formatted cell as YYYY-MM', () => {
    expect(recordMonth('2026-09-12')).toBe('2026-09')
    expect(recordMonth('November 2026')).toBe('2026-11')
    expect(recordMonth('Sep 2026')).toBe('2026-09')
  })

  it('is null for anything else', () => {
    for (const s of ['', 'soon', 'Smarch 2026']) expect(recordMonth(s)).toBeNull()
  })
})

describe('bestSeason and frameTier', () => {
  const ranked = (season: number, rank: string): SoloRecord => ({ ...rec(season, ''), rank })

  it('takes a placement over any %, then the lower one, skipping unranked seasons', () => {
    expect(
      bestSeason([ranked(41, '2.10%'), ranked(42, '#12'), ranked(43, ''), ranked(44, '#3')])
        ?.season,
    ).toBe(44)
    expect(
      bestSeason([ranked(41, '8.40%'), ranked(42, '2.10%'), ranked(43, '2.10%')])?.season,
    ).toBe(43)
    expect(bestSeason([ranked(41, '')])).toBeNull()
  })

  it('gives the frame tier by cutoff', () => {
    expect(['#12', '3%', '3.01%', '10%', '10.5%', ''].map(frameTier)).toEqual([3, 3, 2, 2, 1, null])
  })
})

describe('rushTotal', () => {
  const hit = (season: number, weakness: string, damage: string): SoloRecord => ({
    ...rec(season, ''),
    weakness,
    damage,
  })

  it('adds each weakness best damage once, skipping unreadable seasons', () => {
    const { total, best } = rushTotal([
      hit(41, 'Wind', '9,000,000,000'),
      hit(42, 'Fire', '10000000000'),
      hit(43, 'Wind', '12,000,000,000'),
      hit(44, 'Fire', '8,000,000,000'),
      hit(45, '', '50,000,000,000'),
      hit(46, 'Iron', ''),
    ])
    expect(total).toBe(22_000_000_000)
    expect(best.map((s) => s.season).sort()).toEqual([42, 43])
  })

  it('is zero with nothing to add', () => {
    expect(rushTotal([])).toEqual({ total: 0, best: [] })
  })
})
