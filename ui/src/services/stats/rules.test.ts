import { describe, expect, it } from 'vitest'

import {
  allMax,
  cellGameDay,
  firstMax,
  groupByGameDay,
  longestGap,
  most,
  streak,
  topWithCount,
} from './rules'

describe('stats rules', () => {
  it('gives a tie to the earliest row', () => {
    const rows = [
      { id: 'a', n: 1 },
      { id: 'b', n: 3 },
      { id: 'c', n: 3 },
    ]
    expect(firstMax(rows, (r) => r.n)?.id).toBe('b')
    expect(firstMax(rows, (r) => -r.n)?.id).toBe('a')
    expect(firstMax([], () => 0)).toBeUndefined()
  })
  it('keeps every item with the top score, in order', () => {
    const rows = [
      { id: 'a', n: 3 },
      { id: 'b', n: 1 },
      { id: 'c', n: 3 },
    ]
    expect(allMax(rows, (r) => r.n).map((r) => r.id)).toEqual(['a', 'c'])
    expect(allMax(rows, (r) => -r.n).map((r) => r.id)).toEqual(['b'])
    expect(allMax([], () => 0)).toEqual([])
  })
  it('names the most frequent value with its count, skipping blanks', () => {
    const top = topWithCount(['', 'Elysion', 'Tetra', 'Tetra', 'Elysion', 'Abnormal'], 'drop')
    expect(top).toEqual({
      answer: 'Elysion, 2 drops',
      breakdown: {
        tied: ['Elysion, 2 drops', 'Tetra, 2 drops'],
        rows: ['Elysion, 2 drops', 'Tetra, 2 drops', 'Abnormal, 1 drop'],
      },
    })
    expect(topWithCount(['Tetra'], 'drop').breakdown).toEqual({ tied: [], rows: ['Tetra, 1 drop'] })
    expect(topWithCount(['', ''], 'drop').answer).toBeNull()
    expect(topWithCount(['a', 'a'], 'copy', 'copies').answer).toBe('a, 2 copies')
  })
  it('lists every gap, widest first, and ties between them', () => {
    const gap = longestGap(['2026-01-01', '2026-01-11', '2026-01-15'], '2026-01-25')
    expect(gap.answer).toBe('10 days, from 1 Jan 2026')
    expect(gap.breakdown).toEqual({
      tied: ['10 days, from 1 Jan 2026', '10 days, from 15 Jan 2026'],
      rows: ['10 days, from 1 Jan 2026', '10 days, from 15 Jan 2026', '4 days, from 11 Jan 2026'],
    })
  })
  it('lists every streak, longest first', () => {
    const days = ['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05', '2026-01-06']
    const s = streak(
      days.map((day) => ({ day })),
      () => true,
    )
    expect(s.answer).toBe('3 days, from 4 Jan 2026')
    expect(s.breakdown).toEqual({
      tied: [],
      rows: ['3 days, from 4 Jan 2026', '2 days, from 1 Jan 2026'],
    })
  })
  it('most leaves zeros out of the rows', () => {
    const list = [
      { n: 0, d: 'a' },
      { n: 2, d: 'b' },
      { n: 2, d: 'c' },
    ]
    expect(most(list, (x) => x.d)).toEqual({
      answer: '2 (b)',
      breakdown: { tied: ['2 (b)', '2 (c)'], rows: ['2 (b)', '2 (c)'] },
    })
    expect(most([{ n: 0 }], () => '')).toEqual({
      answer: '0',
      breakdown: { tied: [], rows: [] },
      quantity: 0,
    })
    expect(most([], () => '').answer).toBeNull()
  })
  it('takes the game day of a date cell, shifting only timestamps', () => {
    expect(cellGameDay('2024-08-22')).toBe('2024-08-22')
    // WIB timestamps: the game day turns over at 03:00 WIB.
    expect(cellGameDay('2024-08-22 02:59:59')).toBe('2024-08-21')
    expect(cellGameDay('2024-08-22 03:00:00')).toBe('2024-08-22')
    expect(cellGameDay(45526)).toBe('2024-08-22') // serial date
    expect(cellGameDay(45526 + 2 / 24)).toBe('2024-08-21') // serial 02:00
    expect(cellGameDay('')).toBeNull()
    expect(cellGameDay('soon')).toBeNull()
    expect(cellGameDay('2024-08-22 25:00')).toBeNull()
  })
  it('groups rows by game day, oldest day first', () => {
    expect(groupByGameDay(['2024-08-23', '', '2024-08-22', '2024-08-23 01:00:00'])).toEqual([
      ['2024-08-22', [2, 3]],
      ['2024-08-23', [0]],
    ])
  })
})
