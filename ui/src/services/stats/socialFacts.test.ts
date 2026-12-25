import { describe, expect, it } from 'vitest'

import { FACTS } from './facts'

import type { ReadCell } from '@/types/sheet'

const fact = (id: string) => FACTS.find((f) => f.id === id)!
// Social: [date, pulls, totalSsr, ssrDetails]; NikkeDatabase: [nikke, rarity, limited, overspec]
const run = (id: string, rows: ReadCell[][], range = 'any period', db: ReadCell[][] = []) =>
  fact(id).compute(
    {
      Social: {
        date: rows.map((r) => r[0]),
        pulls: rows.map((r) => r[1]),
        totalSsr: rows.map((r) => r[2]),
        ssrDetails: rows.map((r) => r[3]),
      },
      NikkeDatabase: {
        nikke: db.map((r) => r[0]),
        rarity: db.map((r) => r[1]),
        limited: db.map((r) => r[2]),
        overspec: db.map((r) => r[3]),
      },
    },
    { range },
    '2026-11-28',
  )
const compute = (...args: Parameters<typeof run>) => run(...args).answer
const breakdown = (...args: Parameters<typeof run>) => run(...args).breakdown

const ROWS = [
  ['2025-12-23', 100, 2, 'Frima, Biscuit'],
  ['2025-12-23', 10, 0, ''],
  ['2026-01-05', 1000, 22, 'Frima'],
  ['2026-11-28', 140, 0, ''],
  ['', '', '', ''],
]
const TIED = [
  ['2026-01-02', 10, 0, ''],
  ['2026-01-01', 10, 0, ''],
]
const DRY = [['2026-01-01', 10, 0, '']]

// [id, range, rows, expected]
const CASES: [string, string, ReadCell[][], string | null][] = [
  ['pulls', 'any period', ROWS, '1,250'],
  ['pulls', 'in 2025', ROWS, '110'],
  ['pulls', 'in 2022', ROWS, '0'],
  ['ssr', 'any period', ROWS, '24'],
  ['ssr', 'any period', DRY, '0'],
  ['luck', 'any period', ROWS, '1.9 (24 of 1,250)'],
  ['luck', 'any period', DRY, '0 (0 of 10)'],
  ['luck', 'in 2022', ROWS, null],
  ['biggest-day', 'any period', ROWS, '1,000 (5 Jan 2026)'],
  ['biggest-day', 'in 2025', ROWS, '110 (23 Dec 2025)'], // same-day sessions are summed
  ['biggest-day', 'any period', TIED, '10 (1 Jan 2026)'], // tie: earliest day
  ['biggest-day', 'in 2022', ROWS, null],
]

const DB = [
  ['Frima', 'SSR', false, false],
  ['Biscuit', 'SSR', 'FALSE', ''],
  ['Pepper', 'SSR', '', ''],
  ['Rapi', 'SR', false, false],
  ['Rupee: Winter Shopper', 'SSR', true, false],
  ['Noah', 'SSR', false, 'TRUE '], // hand-typed trailing space
]

describe('social facts', () => {
  it.each(CASES)('social-%s %s', (id, range, rows, expected) => {
    expect(compute(`social-${id}`, rows, range)).toBe(expected)
  })

  it('social-missing counts the pool names never pulled', () => {
    expect(compute('social-missing', ROWS, undefined, DB)).toBe('1')
    expect(compute('social-missing', DRY, undefined, DB)).toBe('3')
    expect(compute('social-missing', ROWS, undefined, DB.slice(0, 2))).toBe('0')
    expect(compute('social-missing', ROWS, undefined, DB.slice(3))).toBeNull() // no pool
  })

  it('lists the rows behind each answer, newest first', () => {
    expect(breakdown('social-pulls', ROWS, 'in 2025').rows).toEqual([
      '23 Dec 2025 · 10 pulls',
      '23 Dec 2025 · 100 pulls',
    ])
    expect(breakdown('social-ssr', ROWS).rows).toEqual([
      '5 Jan 2026 · 22 SSRs · Frima',
      '23 Dec 2025 · 2 SSRs · Frima, Biscuit',
    ])
    expect(breakdown('social-ssr', DRY).rows).toEqual([])
    expect(breakdown('social-luck', DRY).rows).toEqual(['1 Jan 2026 · 10 pulls · 0 SSRs'])
    expect(breakdown('social-luck', ROWS, 'in 2022').rows).toEqual([])
    expect(breakdown('social-biggest-day', TIED)).toEqual({
      tied: ['10 (1 Jan 2026)', '10 (2 Jan 2026)'],
      rows: ['10 (1 Jan 2026)', '10 (2 Jan 2026)'],
    })
    expect(breakdown('social-biggest-day', ROWS, 'in 2025').rows).toEqual(['110 (23 Dec 2025)'])
    expect(breakdown('social-missing', ROWS, undefined, DB).rows).toEqual(['Pepper'])
  })

  it('has all 5 facts in Pulls', () => {
    const facts = FACTS.filter((f) => f.id.startsWith('social-'))
    expect(facts).toHaveLength(5)
    expect(facts.every((f) => f.category === 'Pulls')).toBe(true)
  })
})
