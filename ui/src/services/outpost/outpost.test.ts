import { describe, expect, it } from 'vitest'

import { boxValue, MAXED, readOutpostLevel, readRates, total, type Rates } from './outpost'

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

describe('readOutpostLevel', () => {
  const col = PROFILE_TAB.headers.indexOf('outpostLevel')
  const row = (level: unknown) => PROFILE_TAB.headers.map((_, i) => (i === col ? level : ''))
  const read = (...levels: unknown[]) =>
    readOutpostLevel(api({ [`A1:${'AU'}`]: [[...PROFILE_TAB.headers], ...levels.map(row)] }))

  it('takes the newest row that has a level', async () => {
    expect(await read(745, 746, '')).toBe(746)
  })
  it('is null when none is logged', async () => {
    expect(await read('', '')).toBeNull()
  })
})
