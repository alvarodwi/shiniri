import { describe, expect, it } from 'vitest'

import {
  boxValue,
  levelUps,
  MAXED,
  needFor,
  readLatest,
  readLevelCosts,
  readRates,
  total,
  type Rates,
} from './outpost'

import { PROFILE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'

// Level 700 from the Metadata tab; the expected boxes are what BoxCalc showed at that level.
const L700: Rates = { credits: 755.0721, battleData: 8547.4458, coreDust: 1.3506 }

describe('boxValue', () => {
  it('matches BoxCalc at level 700', () => {
    expect(boxValue(L700.credits, MAXED.credits, 1)).toBe(72486)
    expect(boxValue(L700.credits, MAXED.credits, 24)).toBe(1739686)
    expect(boxValue(L700.battleData, MAXED.battleData, 1)).toBe(743627)
    expect(boxValue(L700.battleData, MAXED.battleData, 24)).toBe(17847066)
    expect(boxValue(L700.coreDust, MAXED.coreDust, 1)).toBe(117)
    expect(boxValue(L700.coreDust, MAXED.coreDust, 24)).toBe(2820)
  })
})

it('total sums count x box over every box size', () => {
  expect(total(L700, { 1: 2, 24: 1 }, 'credits')).toBe(2 * 72486 + 1739686)
  expect(total(L700, {}, 'credits')).toBe(0)
})

const api = (values: Record<string, unknown[][]>): SheetsApi =>
  ({ getValues: async (_id: string, range: string) => values[range.split('!')[1]] }) as SheetsApi

describe('readRates', () => {
  it('finds the header row under the section title', async () => {
    const rates = await readRates(
      api({
        'A:D': [
          ['outpost generation rates'],
          ['level', 'credits_min', 'data_min', 'dust_min'],
          [700, 755.0721, 8547.4458, 1.3506],
          ['', '', '', ''],
        ],
      }),
    )
    expect(rates.get(700)).toEqual(L700)
    expect(rates.size).toBe(1)
  })

  it('rejects renamed headers', async () => {
    await expect(
      readRates(api({ 'A:D': [['level', 'credits', 'data_min', 'dust_min']] })),
    ).rejects.toThrow(/headers changed/)
  })
})

describe('readLatest', () => {
  const read = (...rows: Record<string, unknown>[]) =>
    readLatest(
      api({
        'A1:AU': [
          [...PROFILE_TAB.headers],
          ...rows.map((r) => PROFILE_TAB.headers.map((h) => r[h] ?? '')),
        ],
      }),
    )
  const stock = { date: '2026-12-02', credits: 5, battleData: 6, coreDust: 0 }

  it('takes the newest row that has each value', async () => {
    const got = await read(
      { outpostLevel: 746, synchroLevel: 800 },
      { ...stock, outpostLevel: 747 },
      { date: '2026-12-03' },
    )
    expect(got.outpostLevel).toBe(747)
    expect(got.synchroLevel).toBe(800)
    expect(got.stock).toEqual({
      date: '2026-12-02',
      have: { credits: 5, battleData: 6, coreDust: 0 },
    })
  })
  it('is null when none is logged', async () => {
    expect(await read({}, {})).toEqual({ outpostLevel: null, synchroLevel: null, stock: null })
  })
})

describe('readLevelCosts', () => {
  it('reads the block beside the rates', async () => {
    const costs = await readLevelCosts(
      api({
        'Y:AB': [
          ['synchro leveling requirements'],
          ['level', 'credit', 'battledata', 'coredust'],
          [801, 3, 2, 1],
        ],
      }),
    )
    expect(costs.get(801)).toEqual({ credits: 3, battleData: 2, coreDust: 1 })
  })
  it('rejects renamed headers', async () => {
    await expect(
      readLevelCosts(api({ 'Y:AB': [['level', 'credits', 'battledata', 'coredust']] })),
    ).rejects.toThrow(/headers changed/)
  })
})

describe('levelUps and needFor', () => {
  const cost = { credits: 10, battleData: 5, coreDust: 1 }
  const costs = new Map([
    [801, cost],
    [802, cost],
    [803, cost],
  ])

  it('stops at the resource that comes up short', () => {
    const got = levelUps(costs, 801, { credits: 35, battleData: 100, coreDust: 2 })
    expect(got).toEqual({
      levels: 2,
      left: { credits: 15, battleData: 90, coreDust: 0 },
      stoppedBy: 'coreDust',
    })
  })
  it('stops where the table ends', () => {
    expect(levelUps(costs, 801, { credits: 1e9, battleData: 1e9, coreDust: 1e9 }).stoppedBy).toBe(
      'table',
    )
    expect(levelUps(costs, 801, { credits: 1e9, battleData: 1e9, coreDust: 1e9 }).levels).toBe(3)
  })
  it('sums the cost up to the goal, and is null across a gap', () => {
    expect(needFor(costs, 801, 803)).toEqual({ credits: 20, battleData: 10, coreDust: 2 })
    expect(needFor(costs, 801, 805)).toBeNull()
  })
})
