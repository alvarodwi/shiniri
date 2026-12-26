import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  boxValue,
  cleanCounts,
  fundsTotal,
  levelUps,
  MAX_BOXES,
  MAXED,
  needFor,
  oneHourBoxes,
  latestOf,
  readLevelCosts,
  readLocal,
  readRates,
  saveLocal,
  toLevel,
  total,
  wholeUpTo,
  type Counts,
  type Rates,
} from './outpost'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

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

const NONE: Counts = {
  credits: {},
  battleData: {},
  coreDust: {},
  challenger: { battleData: 0, coreDust: 0 },
  supply: { credits: 0, battleData: 0, coreDust: 0 },
  growth: {},
}

it('total sums count x box over every box size', () => {
  expect(total(L700, { ...NONE, credits: { 1: 2, 24: 1 }, coreDust: { 1: 5 } }, 'credits')).toBe(
    2 * 72486 + 1739686,
  )
  expect(total(L700, NONE, 'credits')).toBe(0)
})

it('total adds challenger boxes to the resource they are opened as, flat', () => {
  const counts: Counts = {
    ...NONE,
    coreDust: { 1: 1 },
    challenger: { battleData: 2, coreDust: 3 },
  }
  expect(total(L700, counts, 'coreDust')).toBe(117 + 3 * 16)
  expect(total(L700, counts, 'battleData')).toBe(2 * 88458)
  expect(total(L700, counts, 'credits')).toBe(0)
})

describe('fundsTotal', () => {
  it('opens a CG supply box as 3H credits, or 1H battle data or core dust', () => {
    const counts: Counts = { ...NONE, supply: { credits: 2, battleData: 1, coreDust: 4 } }
    expect(fundsTotal(L700, counts, 'credits')).toBe(2 * boxValue(L700.credits, MAXED.credits, 3))
    expect(fundsTotal(L700, counts, 'battleData')).toBe(743627)
    expect(fundsTotal(L700, counts, 'coreDust')).toBe(4 * 117)
  })
  it('gives a growth set one box of every resource at its hours', () => {
    const counts: Counts = { ...NONE, growth: { 1: 2, 24: 1 } }
    expect(fundsTotal(L700, counts, 'credits')).toBe(2 * 72486 + 1739686)
    expect(fundsTotal(L700, counts, 'battleData')).toBe(2 * 743627 + 17847066)
    expect(fundsTotal(L700, counts, 'coreDust')).toBe(2 * 117 + 2820)
  })
  it('stays apart from total, and is nothing with no funds', () => {
    const counts: Counts = { ...NONE, supply: { credits: 1, battleData: 0, coreDust: 0 } }
    expect(total(L700, counts, 'credits')).toBe(0)
    expect(fundsTotal(L700, NONE, 'credits')).toBe(0)
  })
})

describe('what the browser keeps', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })
  it('comes back as it was, and is gone once it is null', () => {
    saveLocal('key', { a: 1 })
    expect(readLocal('key')).toEqual({ a: 1 })
    saveLocal('key', null)
    expect(localStorage.getItem('key')).toBeNull()
  })
  it('reads as nothing when it is junk or blocked, and a full store throws nothing', () => {
    localStorage.setItem('key', '{not json')
    expect(readLocal('key')).toBeNull()
    const refuse = () => {
      throw new DOMException('No', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    expect(readLocal('key')).toBeNull()
    expect(() => saveLocal('key', 1)).not.toThrow()
  })
})

describe('typed numbers', () => {
  it('wholeUpTo drops fractions, negatives and NaN, and clamps infinity', () => {
    expect(wholeUpTo(2.9, 10)).toBe(2)
    expect(wholeUpTo(-5, 10)).toBe(0)
    expect(wholeUpTo(NaN, 10)).toBe(0)
    expect(wholeUpTo(Infinity, 10)).toBe(10)
  })
  it('toLevel needs a whole number from 1', () => {
    expect(toLevel(747.8)).toBe(747)
    expect(toLevel(0)).toBeNull()
    expect(toLevel(-3)).toBeNull()
    expect(toLevel(NaN)).toBeNull()
  })
  it('cleanCounts keeps only sane stored counts', () => {
    expect(cleanCounts(null)).toEqual(NONE)
    expect(cleanCounts('x')).toEqual(NONE)
    expect(
      cleanCounts({ credits: { 24: 3, 1: -2, 2: 'a', 8: 1e99 }, battleData: null, coreDust: [] }),
    ).toEqual({ ...NONE, credits: { 24: 3, 8: MAX_BOXES } })
  })
  it('cleanCounts reads challenger counts, and counts saved before them as none', () => {
    expect(
      cleanCounts({ challenger: { battleData: 2.9, coreDust: 1e99, other: 4 } }).challenger,
    ).toEqual({ battleData: 2, coreDust: MAX_BOXES })
    expect(cleanCounts({ credits: { 1: 1 } }).challenger).toEqual({ battleData: 0, coreDust: 0 })
  })
  it('cleanCounts reads investment funds, and counts saved before them as none', () => {
    const got = cleanCounts({
      supply: { credits: 3.7, battleData: -1, coreDust: 1e99, other: 4 },
      growth: { 24: 2, 1: 'a', 3: 5, 8: -2 },
    })
    expect(got.supply).toEqual({ credits: 3, battleData: 0, coreDust: MAX_BOXES })
    expect(got.growth).toEqual({ 24: 2 })
    const old = cleanCounts({ credits: { 1: 1 } })
    expect(old.supply).toEqual(NONE.supply)
    expect(old.growth).toEqual({})
  })
})

const api = (values: Record<string, ReadCell[][]>): SheetsApi =>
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

describe('latestOf', () => {
  const read = async (...rows: Record<string, ReadCell>[]) => {
    const heads = [...new Set(rows.flatMap(Object.keys))]
    return latestOf(
      table(
        heads.join(' '),
        rows.map((r) => heads.map((h) => r[h] ?? '')),
      ),
    )
  }
  const stock = { date: '2026-12-02', credits: 5, battleData: 6, coreDust: 0 }

  it('takes the newest row that has each value', async () => {
    const got = await read(
      { outpostLevel: 746, synchroLevel: 800, date: '2026-12-01' },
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
  it('turns a date serial into an ISO date', async () => {
    const got = await read({ ...stock, date: 46349, outpostLevel: 747 })
    expect(got.stock?.date).toBe('2026-11-23')
  })
  it('is null when none is logged', async () => {
    expect(await read({}, {})).toEqual({
      outpostLevel: null,
      synchroLevel: null,
      stock: null,
    })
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

describe('oneHourBoxes', () => {
  it('rounds the 1H boxes up, and is null with nothing short or a worthless box', () => {
    // A level 700 1H credits box is 72486.
    expect(oneHourBoxes(72486, L700, 'credits')).toBe(1)
    expect(oneHourBoxes(72487, L700, 'credits')).toBe(2)
    expect(oneHourBoxes(0, L700, 'credits')).toBeNull()
    expect(oneHourBoxes(-5, L700, 'credits')).toBeNull()
    expect(oneHourBoxes(10, { credits: 0, battleData: 0, coreDust: 0 }, 'credits')).toBeNull()
  })
})
