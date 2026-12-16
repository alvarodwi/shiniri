import { describe, expect, it } from 'vitest'

import { ANOMALY } from './anomaly'
import { ALL_TIME, computeGroup, num, periodOptions } from './engine'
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

  it('reads the first number of an answer', () => {
    expect(num('Rp482,333 ($29.97)')).toBe(482333)
    expect(num(null)).toBeNull()
    expect(num('none')).toBeNull()
  })

  it('shares a bar block over its total and adds the all-time sub-line for a year', async () => {
    const [bySource] = await run(PULLS, '2026')
    expect(bySource.total?.value).toBe(
      String(bySource.rows.reduce((n, r) => n + (num(r.value) ?? 0), 0)),
    )
    expect(bySource.rows.reduce((n, r) => n + (r.share ?? 0), 0)).toBeCloseTo(1)
    expect(bySource.rows[0].all).toBeDefined()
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
    expect(num(hero.rows[0].value)).toBeGreaterThan(0)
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
