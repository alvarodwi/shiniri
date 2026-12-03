import { LEVEL_COST_TAB, OUTPOST_RATES_TAB, PROFILE_TAB, type TabSpec } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTab } from '@/services/overcore/overcore'
import { checkHeaders } from '@/services/sheets/tabWriter'

export const HOURS = [1, 2, 4, 8, 12, 24] as const
export type Resource = 'credits' | 'battleData' | 'coreDust'
export const RESOURCES: Resource[] = ['credits', 'battleData', 'coreDust']
export type Rates = Record<Resource, number>

// Tactics Academy fully researched, which can't be undone in game. Source: BoxCalc's modifiers.
export const MAXED: Rates = { credits: 1.6, battleData: 1.45, coreDust: 1.45 }

// A four-column block of Metadata (`level` plus one number per resource), found by its header row.
async function readBlock(api: SheetsApi, spec: TabSpec, cols: string): Promise<Map<number, Rates>> {
  const rows = await api.getValues(spec.spreadsheetId, `'Metadata'!${cols}`, 'UNFORMATTED_VALUE')
  const at = rows.findIndex((r) => String(r[0]).trim() === spec.headers[0])
  if (at < 0) throw new Error(`Metadata: no \`level\` header row in columns ${cols}.`)
  checkHeaders(spec, rows[at].map(String))
  const map = new Map<number, Rates>()
  for (const [level, credits, battleData, coreDust] of rows.slice(at + 1))
    if (Number(level) > 0)
      map.set(Number(level), { credits: +credits, battleData: +battleData, coreDust: +coreDust })
  return map
}

// Base per-minute rates by outpost level, from Metadata (the game's table, levels 1-800).
export const readRates = (api: SheetsApi) => readBlock(api, OUTPOST_RATES_TAB, 'A:D')

// What one synchro level-up costs, by the level you stand at (LevelTable, levels 1-1000).
export const readLevelCosts = (api: SheetsApi) => readBlock(api, LEVEL_COST_TAB, 'Y:AB')

export type Latest = {
  outpostLevel: number | null
  synchroLevel: number | null
  // The newest snapshot that has all three currencies, and its date.
  stock: { date: string; have: Rates } | null
}

// Rows are appended, so the last one with a value is the newest.
export async function readLatest(api: SheetsApi): Promise<Latest> {
  const at = (h: string) => PROFILE_TAB.headers.indexOf(h)
  const rows = (await readTab(api, PROFILE_TAB)).slice(1).reverse()
  const num = (r: unknown[], h: string) => (r[at(h)] === '' ? NaN : Number(r[at(h)]))
  const level = (h: string) => rows.map((r) => num(r, h)).find((x) => x > 0) ?? null
  const full = rows.find((r) => RESOURCES.every((k) => num(r, k) >= 0))
  return {
    outpostLevel: level('outpostLevel'),
    synchroLevel: level('synchroLevel'),
    stock: full
      ? {
          date: String(full[at('date')]),
          have: {
            credits: num(full, 'credits'),
            battleData: num(full, 'battleData'),
            coreDust: num(full, 'coreDust'),
          },
        }
      : null,
  }
}

// One box: whole units, rounded down per box like BoxCalc's ROUNDDOWN.
export const boxValue = (perMin: number, mod: number, hours: number) =>
  Math.floor(perMin * mod * 60 * hours)

export const perHour = (perMin: number, mod: number) => perMin * mod * 60

export function total(rates: Rates, counts: Record<number, number>, resource: Resource): number {
  return HOURS.reduce(
    (sum, h) => sum + boxValue(rates[resource], MAXED[resource], h) * (counts[h] || 0),
    0,
  )
}

// Spend `have` on level-ups from `from`, a level at a time, until one can't be paid or the table
// ends. `stoppedBy` is the first resource that came up short, or 'table' when there was no row.
export function levelUps(costs: Map<number, Rates>, from: number, have: Rates) {
  const left = { ...have }
  let level = from
  for (;;) {
    const cost = costs.get(level)
    if (!cost) return { levels: level - from, left, stoppedBy: 'table' as const }
    const short = RESOURCES.find((r) => left[r] < cost[r])
    if (short) return { levels: level - from, left, stoppedBy: short }
    for (const r of RESOURCES) left[r] -= cost[r]
    level++
  }
}

// Everything the level-ups from `from` up to `goal` cost, or null when the table has a gap.
export function needFor(costs: Map<number, Rates>, from: number, goal: number): Rates | null {
  const need: Rates = { credits: 0, battleData: 0, coreDust: 0 }
  for (let l = from; l < goal; l++) {
    const cost = costs.get(l)
    if (!cost) return null
    for (const r of RESOURCES) need[r] += cost[r]
  }
  return need
}
