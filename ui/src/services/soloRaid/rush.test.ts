import { describe, expect, it } from 'vitest'

import { recordMonth, rushYear, rushYears } from './rush'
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
  it('opens on the current year when it has data, else the latest', () => {
    expect(rushYear([2026, 2027], '2026-12-12')).toBe(2026)
    expect(rushYear([2026], '2027-01-02')).toBe(2026)
    expect(rushYear([], '2026-12-12')).toBeNull()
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
