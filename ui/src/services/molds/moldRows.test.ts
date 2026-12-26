import { describe, expect, it } from 'vitest'

import {
  HQ_SHARDS_AT,
  hqShardsOf,
  isPerfect,
  moldFamily,
  moldPool,
  moldType,
  MOLD_FAMILIES,
  toRow,
  towerGain,
  towerShardsOf,
} from './moldRows'

import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { table } from '@/services/sheets/testTables'
import type { MoldsEntry } from '@/types/molds'

const nikke = (
  name: string,
  rarity: string,
  manufacturer: string,
  overspec = false,
  limited = manufacturer === 'ABNORMAL',
) => ({ name, rarity, manufacturer, overspec, limited }) as Nikke
const db = [
  nikke('Elysion', 'SSR', 'ELYSION'),
  nikke('Modernia', 'SSR', 'Pilgrim', true),
  nikke('Anis: Star', 'SSR', 'Tetra', true),
  nikke('Asuka', 'SSR', 'ABNORMAL'),
  nikke('Maxwell', 'SSR', 'Missilis'),
  nikke('Soda', 'SR', 'Tetra'),
  nikke('Dorothy: Serendipity', 'SSR', 'Pilgrim', true, true),
  nikke('Anne: Miracle Fairy', 'SSR', 'MISSILIS', false, true),
]
const names = (t: Parameters<typeof moldPool>[1]) => moldPool(db, t).map((n) => n.name)

const entry = (over: Partial<MoldsEntry> = {}): MoldsEntry => ({
  date: '2026-11-21',
  moldType: 'Yellow Mold',
  amount: '5',
  names: [],
  notes: '',
  ...over,
})

describe('moldPool', () => {
  it('gives only the manufacturer SSRs, case-insensitively', () => {
    expect(names('Elysion Mold')).toEqual(['Elysion'])
    expect(names('Elysion Perfect Mold')).toEqual(['Elysion'])
    expect(names('Pilgrim Mold')).toEqual(['Modernia', 'Anis: Star'])
    expect(names('Tetra Mold')).toEqual([])
  })

  it('gives every non-overspec, non-limited SSR for mixed molds', () => {
    for (const t of ['Yellow Mold', 'Purple Mold', 'HQ Mold', 'HQ Perfect Mold'] as const)
      expect(names(t)).toEqual(['Elysion', 'Maxwell'])
  })
})

it('isPerfect', () => {
  expect(isPerfect('HQ Perfect Mold')).toBe(true)
  expect(isPerfect('HQ Mold')).toBe(false)
})

describe('toRow', () => {
  it('builds columns A-F', () => {
    expect(toRow(entry({ amount: ' 5 ', names: ['Maiden', 'Folkwang'], notes: ' ok ' }))).toEqual([
      '2026-11-21',
      'Yellow Mold',
      5,
      2,
      "'Maiden, Folkwang",
      "'ok",
    ])
  })

  it('allows zero SSRs on a plain mold', () => {
    expect(toRow(entry({ moldType: 'Purple Mold', amount: '1' }))).toEqual([
      '2026-11-21',
      'Purple Mold',
      1,
      0,
      '',
      '',
    ])
  })

  it('allows the same name twice', () => {
    expect(toRow(entry({ amount: '2', names: ['Liter', 'Liter'] }))?.[3]).toBe(2)
  })

  it('is null while invalid', () => {
    expect(toRow(entry({ date: '' }))).toBeNull()
    expect(toRow(entry({ moldType: '' }))).toBeNull()
    for (const amount of ['', '0', '-1', '2.5', 'x']) expect(toRow(entry({ amount }))).toBeNull()
    expect(toRow(entry({ amount: '1', names: ['A', 'B'] }))).toBeNull()
    expect(toRow(entry({ moldType: 'HQ Perfect Mold', amount: '2', names: ['A'] }))).toBeNull()
  })

  it('accepts a Perfect mold with one name per mold', () => {
    expect(
      toRow(entry({ moldType: 'HQ Perfect Mold', amount: '2', names: ['A', 'B'] })),
    ).not.toBeNull()
  })
})

describe('mold picker mapping', () => {
  it('builds the exact sheet string, and null for Purple Perfect', () => {
    expect(moldType('Pilgrim', true)).toBe('Pilgrim Perfect Mold')
    expect(moldType('HQ', false)).toBe('HQ Mold')
    expect(moldType('Purple', true)).toBeNull()
  })

  it('round-trips every family, and offers none that cannot be built', () => {
    for (const f of MOLD_FAMILIES) {
      const t = moldType(f, false)
      expect(t).not.toBeNull()
      expect(moldFamily(t!)).toBe(f)
    }
    expect(moldFamily('Elysion Perfect Mold')).toBe('Elysion')
  })
})

describe('tower shards', () => {
  it('gives 1 per floor, 5 on every 5th, Perfect 5 on every 20th (Pilgrim 30th)', () => {
    expect(towerGain('Elysion', false, 0, 5)).toBe(9)
    expect(towerGain('Elysion', true, 899, 900)).toBe(5)
    expect(towerGain('Elysion', true, 899, 920)).toBe(5 + 5) // 900 and 920
    expect(towerGain('Pilgrim', true, 899, 920)).toBe(5) // 900 only
    expect(towerGain('Pilgrim', false, 919, 920)).toBe(5)
  })

  it('adds floors since the calibration day and takes 50 per mold opened after it', () => {
    const profile = table('date elysionTower missilisTower tetraTower pilgrimTower', [
      ['2026-12-01', '890', '890', '890', '890'],
      ['2026-12-02', '895', '895', '895', '895'],
      ['2026-12-03', '900', '900', '900', '900'],
    ])
    const mold = table('date moldType pulls', [
      ['2026-12-02', 'Elysion Mold', '1'], // before the reading: already in it
      ['2026-12-03', 'Elysion Mold', '2'],
    ])
    const out = towerShardsOf(mold, profile)
    // 896..900: 1+1+1+1+5 = 9 normal; 900 is a Perfect floor in every tower
    expect(out?.['Elysion Mold']).toBe(104 + 9 - 100)
    expect(out?.['Pilgrim Mold']).toBe(149 + 9)
    expect(out?.['Pilgrim Perfect Mold']).toBe(25)
    expect(out?.['Tetra Perfect Mold']).toBe(15)
    expect(towerShardsOf(mold, {})).toBeNull()
  })
  it('leaves out only the tower without a floor to start from', () => {
    const profile = table('date elysionTower missilisTower tetraTower pilgrimTower', [
      ['2026-12-01', '', '890', '890', '890'],
      ['2026-12-03', '900', '890', '890', '890'],
    ])
    const out = towerShardsOf({}, profile)
    expect(out?.['Elysion Mold']).toBeUndefined()
    expect(out?.['Elysion Perfect Mold']).toBeUndefined()
    expect(out?.['Missilis Mold']).toBe(104)
  })
})

describe('hqShardsOf', () => {
  it('starts at the calibration and counts only rows from its date', () => {
    const mold = table('date moldType pulls totalSsr', [
      ['2026-10-24', 'HQ Mold', 4, 0], // before: already in the reading
      [HQ_SHARDS_AT.date, 'HQ Mold', 10, 3],
      ['2099-01-01', 'Yellow Mold', 10, 0],
      ['2099-01-02', 'HQ Perfect Mold', 1, 1],
    ])
    expect(hqShardsOf(mold)).toBe(HQ_SHARDS_AT.shards + 7 * 12 - 50)
    expect(hqShardsOf({})).toBe(HQ_SHARDS_AT.shards)
  })
})
