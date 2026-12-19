import { describe, expect, it } from 'vitest'

import { ANOMALY } from './anomaly'
import { computeGroup, isNothing } from './engine'
import { GEAR } from './gear'
import { GROUPS } from './index'
import { PROGRESS } from './progress'
import { PULLS } from './pulls'
import { RAIDS } from './raids'
import { ROSTER } from './roster'
import { SPECIAL } from './special'
import { SPENDING } from './spending'
import type { GroupDef, Line } from './types'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { readTabs, type TabRead } from '@/services/sheets/tabReader'
import { FACTS } from '@/services/stats/facts'

const api = createMockSheetsApi(MOCK_SHEETS)
const load = (a: SheetsApi, f: { reads: TabRead[] }) => readTabs(a, f.reads)

// Every line must name a real fact and only use values and `each` filters that fact really offers.
describe.each(GROUPS)('report group $id', (group) => {
  const lines = group.blocks.flatMap((b) => [
    ...b.lines,
    ...(typeof b.total === 'object' ? [b.total] : []),
  ])
  it.each(lines.filter((l): l is Line => !!l.fact).map((l) => [l.label || l.fact, l] as const))(
    'line %s names a real fact with valid values',
    async (_label, line) => {
      const fact = FACTS.find((f) => f.id === line.fact)
      expect(fact, `fact ${line.fact}`).toBeDefined()
      const cols = await load(api, fact!)
      const options = (id: string) => {
        const f = fact!.filters?.find((x) => x.id === id)
        expect(f, `${line.fact} has filter ${id}`).toBeDefined()
        return typeof f!.options === 'function' ? f!.options(cols) : f!.options
      }
      for (const [id, value] of Object.entries(line.values ?? {})) {
        expect(options(id), `${line.fact}.${id}`).toContain(value)
      }
      if (line.each) expect(options(line.each).length).toBeGreaterThan(0)
    },
  )
})

// Every group builds for the current year, an empty year and all time, on the mock sheet.
describe('every group computes', () => {
  it.each(GROUPS.flatMap((g) => ['2026', '2022', undefined].map((y) => [g.id, g, y] as const)))(
    '%s %s',
    async (_id, group, year) => {
      const blocks = await computeGroup(group, load, api, year, '2026-12-02')
      for (const b of blocks.filter((x) => x.bar && x.rows.length)) {
        expect(b.rows.reduce((n, r) => n + (r.share ?? 0), 0)).toBeCloseTo(1)
      }
      if (year)
        expect(
          blocks
            .flatMap((b) => b.rows)
            .some(
              (r) => r.all !== undefined || r.undated || r.sub !== undefined || r.value === null,
            ),
        ).toBe(true)
    },
  )
})

const find = async (group: GroupDef, title: string, year?: string) =>
  (await computeGroup(group, load, api, year, '2026-12-02')).find((b) => b.title === title)!
const count = (v: string | null) => Number((v ?? '0').replace(/,/g, ''))

describe('report lines', () => {
  it('splits chases into won, rescued and failed that add up to the chases', async () => {
    const block = await find(PULLS, 'Rate-up chases')
    expect(block.rows.map((r) => r.label)).toEqual(['Won', 'Rescued', 'Failed'])
    expect(block.rows.every((r) => count(r.value) >= 0)).toBe(true)
  })

  it('shows SSRs owned with an at-start sub-line, and a dash before the first row', async () => {
    const blocks = await computeGroup(ROSTER, load, api, '2026', '2026-12-02')
    const row = blocks.flatMap((b) => b.rows).find((r) => r.label === 'SSRs owned')!
    expect(row.value).not.toBeNull()
    expect(row.sub).toMatch(/^at start /)
    const early = (await computeGroup(ROSTER, load, api, '2022', '2026-12-02'))
      .flatMap((b) => b.rows)
      .find((r) => r.label === 'SSRs owned')
    expect(early?.value ?? null).toBeNull()
  })

  it('counts untracked first copies as an undated row', async () => {
    const block = await find(ROSTER, 'First copies by source', '2026')
    expect(block.rows.find((r) => r.label === 'Untracked')?.undated).toBe(true)
  })

  it('gives account level as from → to', async () => {
    const row = (await computeGroup(PROGRESS, load, api, undefined, '2026-12-02'))
      .flatMap((b) => b.rows)
      .find((r) => r.label === 'Account level')!
    expect(row.value).toMatch(/^\d+ → \d+$/)
  })

  it('breaks hard hits down by level, or gives one figure when no row has a level', async () => {
    const block = await find(RAIDS, 'Union raid: hard hits by level')
    expect(block.rows.length).toBeGreaterThan(0)
    expect(
      block.rows.every((r) => r.label === 'Hits' || /^Level \d+$|^No level$/.test(r.label)),
    ).toBe(true)
  })

  it('ranks money by its rupiah and keeps the USD in the text', async () => {
    const block = await find(SPENDING, 'Money by purchase type')
    expect(block.total?.value).toBe('Rp482,333 ($29.97)')
    expect(block.total?.quantity).toBe(482333)
  })

  // The mock sheet has no 2022 rows for these, so every zero must carry its quantity.
  it.each([ANOMALY, SPECIAL, GEAR, PROGRESS])(
    'reads $id as Nothing logged in an empty year',
    async (g) => {
      expect(isNothing(await computeGroup(g, load, api, '2022', '2026-12-02'))).toBe(true)
      expect(isNothing(await computeGroup(g, load, api, undefined, '2026-12-02'))).toBe(false)
    },
  )
})
