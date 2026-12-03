import { OUTPOST_RATES_TAB, PROFILE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTab } from '@/services/overcore/overcore'
import { checkHeaders } from '@/services/sheets/tabWriter'

export const HOURS = [1, 2, 4, 8, 12, 24] as const
export type Resource = 'credits' | 'battleData' | 'coreDust'
export const RESOURCES: Resource[] = ['credits', 'battleData', 'coreDust']
export type Rates = Record<Resource, number>

// Tactics Academy fully researched, which can't be undone in game. Source: BoxCalc's modifiers.
export const MAXED: Rates = { credits: 1.6, battleData: 1.45, coreDust: 1.45 }

// Base per-minute rates by outpost level, from Metadata (the game's table, levels 1-800).
export async function readRates(api: SheetsApi): Promise<Map<number, Rates>> {
  const rows = await api.getValues(
    OUTPOST_RATES_TAB.spreadsheetId,
    `'Metadata'!A:D`,
    'UNFORMATTED_VALUE',
  )
  const at = rows.findIndex((r) => String(r[0]).trim() === OUTPOST_RATES_TAB.headers[0])
  if (at < 0) throw new Error('Metadata: no `level` header row in columns A:D.')
  checkHeaders(OUTPOST_RATES_TAB, rows[at].map(String))
  const map = new Map<number, Rates>()
  for (const [level, credits, battleData, coreDust] of rows.slice(at + 1))
    if (Number(level) > 0)
      map.set(Number(level), { credits: +credits, battleData: +battleData, coreDust: +coreDust })
  return map
}

// The newest Profile snapshot that has an outpost level (rows are appended, so the last one).
export async function readOutpostLevel(api: SheetsApi): Promise<number | null> {
  const col = PROFILE_TAB.headers.indexOf('outpostLevel')
  const rows = (await readTab(api, PROFILE_TAB)).slice(1)
  for (let i = rows.length - 1; i >= 0; i--) {
    const level = Number(rows[i][col])
    if (level > 0) return level
  }
  return null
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
