import { describe, expect, it } from 'vitest'

import { ANOMALY } from './anomaly'
import { ALL_TIME, computeGroup, isNothing, periodOptions } from './engine'
import { HERO } from './hero'
import { PULLS } from './pulls'
import type { GroupDef } from './types'

import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { readTabs } from '@/services/sheets/tabReader'

const TODAY = '2026-12-02'
const api = () => createMockSheetsApi(MOCK_SHEETS)
const run = (g: GroupDef, year?: string) =>
  computeGroup(g, (a, f) => readTabs(a, f.reads), api(), year, TODAY)

describe('report engine', () => {
  it('lists All time, then the current game year down to 2022', () => {
    expect(periodOptions(TODAY)).toEqual([ALL_TIME, '2026', '2025', '2024', '2023', '2022'])
  })

  // A bar block of fixed runs: each answers its own text and quantity.
  const fixed = (...rows: [string, string | null, number?][]): GroupDef => ({
    id: 'x',
    title: 'X',
    blocks: [
      {
        bar: true,
        total: 'sum',
        lines: rows.map(([label, answer, quantity]) => ({
          label,
          run: { reads: [], compute: () => ({ answer, quantity }) },
        })),
      },
    ],
  })

  it('sums and shares a bar block by quantity, not by its text, and formats the total', async () => {
    const [block] = await run(fixed(['a', 'Rp1,500 ($0.10)', 1500], ['b', 'five hundred', 500]))
    expect(block.rows.map((r) => r.share)).toEqual([0.75, 0.25])
    expect(block.total?.value).toBe('2,000')
  })

  it('refuses a bar line whose answer has no quantity', async () => {
    await expect(run(fixed(['a', '12']))).rejects.toThrow('"a" has no quantity')
  })

  it('shares a bar block over its total and adds the all-time sub-line for a year', async () => {
    const [bySource] = await run(PULLS, '2026')
    expect(bySource.total?.quantity).toBe(bySource.rows.reduce((n, r) => n + (r.quantity ?? 0), 0))
    expect(bySource.rows.reduce((n, r) => n + (r.share ?? 0), 0)).toBeCloseTo(1)
    expect(bySource.rows[0].all).toBeDefined()
  })

  it('reads a group as nothing when every row is empty or zero, but not past a text row', () => {
    const block = (...rows: { value: string | null; quantity?: number }[]) => [
      { bar: false, rows: rows.map((r) => ({ label: 'x', ...r })) },
    ]
    expect(isNothing(block({ value: null }, { value: '0', quantity: 0 }))).toBe(true)
    expect(isNothing(block({ value: null }, { value: 'Rapi, 2 copies' }))).toBe(false)
  })

  it('has no sub-line when the period is all time', async () => {
    const [bySource] = await run(PULLS)
    expect(bySource.rows.every((r) => r.all === undefined)).toBe(true)
  })

  it('shows a period with no data as an empty bar block', async () => {
    const blocks = await run(ANOMALY, '2022')
    expect(blocks[0].rows).toEqual([])
  })

  it('gives the hero strip pulls, SSRs, rate and active days', async () => {
    const [hero] = await run(HERO)
    expect(hero.rows.map((r) => r.label)).toEqual(['Pulls', 'SSRs', 'SSR rate', 'Daily cost'])
    expect(hero.rows[0].quantity).toBeGreaterThan(0)
    expect(hero.rows[2].value).toMatch(/%$/)
  })

  it('rejects a line naming an unknown fact', async () => {
    const bad: GroupDef = {
      id: 'x',
      title: 'X',
      blocks: [{ lines: [{ label: 'a', fact: 'nope' }] }],
    }
    await expect(run(bad)).rejects.toThrow('unknown fact')
  })
})
