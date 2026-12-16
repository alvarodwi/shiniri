import { describe, expect, it } from 'vitest'

import {
  damageDelta,
  nextSeason,
  parseDamage,
  pastBosses,
  rankText,
  toRecords,
  toRow,
} from './soloRaidRows'
import type { SoloRecord } from './soloRaidRows'

import { SOLO_RAID_TAB } from '@/config/sheets'
import { table } from '@/services/sheets/testTables'
import type { RaidEntry } from '@/types/soloRaid'

const seasons = (...v: string[]) => ({ season: v })

describe('nextSeason', () => {
  it('is the last season + 1, skipping trailing blanks', () => {
    expect(nextSeason(seasons('1', '2'))).toBe(3)
    expect(nextSeason(seasons('2', '', ' '))).toBe(3)
  })

  it('is the highest season + 1 when rows are out of order', () => {
    expect(nextSeason(seasons('3', '1', '2'))).toBe(4)
  })

  it('is 1 for a header-only tab', () => {
    expect(nextSeason(seasons())).toBe(1)
  })

  it('is null when the last cell is not a number', () => {
    expect(nextSeason(seasons('2', 'x'))).toBeNull()
  })
})

describe('pastBosses', () => {
  it('lists distinct bosses, most recent first', () => {
    expect(pastBosses({ boss: ['A', 'B', 'A', ' ', ''] })).toEqual(['A', 'B'])
  })
})

describe('toRecords', () => {
  it('keeps whole-number seasons, oldest first, reading the month and a percent-number rank', () => {
    const rows = [
      ['12', 46327, 'Gravedigger', 'Fire', 1000, '#3', 'ok'],
      ['', 'stray'],
      ['note to self'],
      [' 11 ', 'Oct 2026', 'Mother Whale', '', '', 0.0412],
    ]
    expect(toRecords(table(SOLO_RAID_TAB.headers.join(' '), rows))).toEqual([
      {
        season: 11,
        month: null,
        boss: 'Mother Whale',
        weakness: '',
        damage: '',
        rank: '4.12%',
        notes: '',
      },
      {
        season: 12,
        month: '2026-11',
        boss: 'Gravedigger',
        weakness: 'Fire',
        damage: '1000',
        rank: '#3',
        notes: 'ok',
      },
    ])
  })
})

describe('parseDamage', () => {
  it('accepts digits with or without separators', () => {
    for (const s of ['12345678901', '12,345,678,901', '12.345.678.901', ' 12 345 678 901 '])
      expect(parseDamage(s)).toBe(12345678901)
  })

  it('rejects empty, zero and non-digits', () => {
    for (const s of ['', '0', '12a', '-5']) expect(parseDamage(s)).toBeNull()
  })

  it('rejects separators that are not thousands groups, so 12.5 is not read as 125', () => {
    for (const s of ['12.5', '1,23,456', '12,345.678']) expect(parseDamage(s)).toBeNull()
  })
})

describe('rankText', () => {
  it('writes a top-% as text with two decimals', () => {
    expect(rankText('percent', '7.95')).toBe("'7.95%")
    expect(rankText('percent', '7.9')).toBe("'7.90%")
    expect(rankText('percent', '100')).toBe("'100.00%")
  })

  it('accepts a comma decimal, as an Indonesian keyboard types it', () => {
    expect(rankText('percent', '7,95')).toBe("'7.95%")
  })

  it('rejects more than two decimals instead of rounding them away', () => {
    for (const s of ['7.955', '0.001', '0.00']) expect(rankText('percent', s)).toBeNull()
  })

  it('rejects a top-% outside (0, 100]', () => {
    for (const s of ['0', '100.01', '', 'abc']) expect(rankText('percent', s)).toBeNull()
  })

  it('writes a placement as #N text, 1 to 100', () => {
    expect(rankText('place', '100')).toBe("'#100")
    for (const s of ['8.5', '0', '101', '']) expect(rankText('place', s)).toBeNull()
  })
})

describe('toRow', () => {
  const entry: RaidEntry = {
    season: 45,
    date: '2026-11-14',
    boss: ' Mother Whale ',
    weakness: 'Electric',
    damage: '12,345,678,901',
    rankMode: 'percent',
    rank: '7.95',
    comments: '',
  }

  it('builds the SoloRaid row', () => {
    expect(toRow(entry)).toEqual([
      45,
      '2026-11-14',
      "'Mother Whale",
      'Electric',
      12345678901,
      "'7.95%",
      '',
    ])
  })

  it('keeps a formula-looking boss as text', () => {
    expect(toRow({ ...entry, boss: '=1+1' })?.[2]).toBe("'=1+1")
  })

  it('writes a blank rank when none is typed yet, in either mode', () => {
    expect(toRow({ ...entry, rank: '' })?.[5]).toBe('')
    expect(toRow({ ...entry, rankMode: 'place', rank: '  ' })?.[5]).toBe('')
  })

  it('is null when a required part is missing or invalid', () => {
    expect(toRow({ ...entry, weakness: null })).toBeNull()
    expect(toRow({ ...entry, season: 0 })).toBeNull()
    expect(toRow({ ...entry, season: null })).toBeNull()
    expect(toRow({ ...entry, boss: ' ' })).toBeNull()
    expect(toRow({ ...entry, date: '' })).toBeNull()
    expect(toRow({ ...entry, damage: 'x' })).toBeNull()
    expect(toRow({ ...entry, rankMode: 'place', rank: '8.5' })).toBeNull()
  })
})

describe('damageDelta', () => {
  const rec = (season: number, weakness: string, damage: string): SoloRecord => ({
    season,
    month: null,
    boss: '',
    weakness,
    damage,
    rank: '',
    notes: '',
  })
  const records = [
    rec(40, 'Wind', '1,000,000'),
    rec(41, 'Iron', '5,000,000'),
    rec(42, 'Wind', '1,500,000'),
    rec(43, 'Fire', '9,000,000'),
    rec(44, 'Wind', '1,200,000'),
  ]

  it('compares against the latest earlier season with the same weakness', () => {
    expect(damageDelta(records, 44)).toEqual({ diff: -300_000, against: 42 })
    expect(damageDelta(records, 42)).toEqual({ diff: 500_000, against: 40 })
  })

  it('is null when no earlier season shares the weakness', () => {
    expect(damageDelta(records, 40)).toBeNull()
    expect(damageDelta(records, 43)).toBeNull()
  })

  it('is null when the weakness is blank or a damage is missing', () => {
    expect(damageDelta([rec(1, '', '10'), rec(2, '', '20')], 2)).toBeNull()
    expect(damageDelta([rec(1, 'Wind', ''), rec(2, 'Wind', '20')], 2)).toBeNull()
    expect(damageDelta([rec(1, 'Wind', '10'), rec(2, 'Wind', '-')], 2)).toBeNull()
    expect(damageDelta([rec(1, 'Wind', '0'), rec(2, 'Wind', '20')], 2)).toBeNull()
  })

  it('reads a raw sheet number as well as formatted text', () => {
    expect(damageDelta([rec(1, 'Iron', '1000'), rec(2, 'Iron', '1,500')], 2)).toEqual({
      diff: 500,
      against: 1,
    })
  })
})
