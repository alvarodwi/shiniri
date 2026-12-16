import { describe, expect, it, vi } from 'vitest'

import { datedRows, latest, memoRanges, readTabs, rowsOf } from './tabReader'

import type { SheetsApi } from '@/services/google/sheetsApi'

const TAB = { spreadsheetId: 's', tab: 'T' }
const api = (getValues: ReturnType<typeof vi.fn>) => ({ getValues }) as unknown as SheetsApi
// Header a,b,c; column A is longer than B (Sheets trims each column at its last filled cell).
const sheet = async (_id: string, range: string) =>
  range.endsWith('1:1')
    ? [['a', 'b', 'c']]
    : range.endsWith('A:A')
      ? [['a'], [1], [2], [3]]
      : [['b'], ['x']]

describe('readTabs', () => {
  it('reads the header row, then each named column unformatted', async () => {
    const getValues = vi.fn(sheet)
    expect(await readTabs(api(getValues), [{ tab: TAB, columns: ['b'] }])).toEqual({
      T: { b: ['x'] },
    })
    expect(getValues.mock.calls).toEqual([
      ['s', "'T'!1:1", 'UNFORMATTED_VALUE'],
      ['s', "'T'!B:B", 'UNFORMATTED_VALUE'],
    ])
  })
  it('pads every column of a tab to its longest', async () => {
    const cols = await readTabs(api(vi.fn(sheet)), [{ tab: TAB, columns: ['a', 'b'] }])
    expect(cols.T).toEqual({ a: [1, 2, 3], b: ['x', '', ''] })
  })
  it('throws on a missing header, unless the column is optional', async () => {
    const read = (r: { columns: string[]; optional?: string[] }) =>
      readTabs(api(vi.fn(sheet)), [{ tab: TAB, ...r }])
    await expect(read({ columns: ['z'] })).rejects.toThrow('Tab T has no header "z".')
    expect(await read({ columns: ['a'], optional: ['z'] })).toEqual({
      T: { a: [1, 2, 3], z: ['', '', ''] },
    })
  })
})

describe('memoRanges', () => {
  it('reads each range once per copy', async () => {
    const getValues = vi.fn(sheet)
    const memo = memoRanges()
    await readTabs(api(getValues), [{ tab: TAB, columns: ['b'] }], memo)
    await readTabs(api(getValues), [{ tab: TAB, columns: ['b'] }], memo)
    expect(getValues).toHaveBeenCalledTimes(2)
  })
  it('does not remember a failed read', async () => {
    const getValues = vi.fn().mockRejectedValueOnce(new Error('boom')).mockImplementation(sheet)
    const memo = memoRanges()
    const reads = [{ tab: TAB, columns: ['b'] }]
    await expect(readTabs(api(getValues), reads, memo)).rejects.toThrow('boom')
    expect(await readTabs(api(getValues), reads, memo)).toEqual({ T: { b: ['x'] } })
  })
})

describe('row view', () => {
  const t = { date: [45992, '', 45991, 45992], n: [' 1 ', 'x', '', 4], s: ['a', 'b'] }
  it('walks every row, ragged or not, with blanks for short and undeclared columns', () => {
    const rows = rowsOf(t)
    expect(rows.map((r) => r.i)).toEqual([0, 1, 2, 3])
    expect(rows.map((r) => r.num('n'))).toEqual([1, null, null, 4])
    expect(rows.map((r) => r.text('s'))).toEqual(['a', 'b', '', ''])
    expect(rows[0].cell('missing')).toBe('')
    expect(rowsOf(undefined)).toEqual([])
  })
  it('datedRows drops undated rows and sorts by day, then sheet row', () => {
    expect(datedRows(t).map((r) => r.i)).toEqual([2, 0, 3])
  })
  it('latest is the last non-blank cell in sheet order', () => {
    expect(latest(rowsOf(t), 'n')).toBe(4)
    expect(latest(rowsOf(t), 's')).toBe('b')
    expect(latest(rowsOf(t), 'missing')).toBeNull()
  })
})
