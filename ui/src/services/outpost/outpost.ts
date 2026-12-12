import { LEVEL_COST_TAB, OUTPOST_RATES_TAB, PROFILE_TAB, type TabSpec } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTab } from '@/services/overcore/overcore'
import { checkHeaders } from '@/services/sheets/tabWriter'

export const HOURS = [1, 2, 4, 8, 12, 24] as const
export type Resource = 'credits' | 'battleData' | 'coreDust'
// The order every list and grid on the page reads in; challenger boxes fill the first two columns.
export const RESOURCES: Resource[] = ['coreDust', 'battleData', 'credits']
export type Rates = Record<Resource, number>
// The in-game currency each resource is, as `CurrencyLabel` and `currencyArt` name it.
export const CURRENCY = {
  credits: 'credits',
  battleData: 'battle_data',
  coreDust: 'core_dust',
} as const
export const LABEL: Record<Resource, string> = {
  credits: 'Credits',
  battleData: 'Battle Data',
  coreDust: 'Core Dust',
}
// One number per resource, from a function of the resource.
export const mapResources = (fn: (r: Resource) => number): Rates => ({
  credits: fn('credits'),
  battleData: fn('battleData'),
  coreDust: fn('coreDust'),
})
// Challenger boxes are flat, not by hours: each one is opened as one or the other.
export const CHALLENGER = { coreDust: 16, battleData: 88458 } as const
export type ChallengerOpen = keyof typeof CHALLENGER
// A CG supply box opens as one box of the resource you pick: 3H credits, 1H battle data or 1H core dust.
export const SUPPLY_HOURS: Record<Resource, number> = { coreDust: 1, battleData: 1, credits: 3 }
// Each resource has its own boxes and they are opened separately: boxes held, by resource then hours.
// `challenger` is how many challenger boxes you'd open as each of its two prizes.
// Investment funds are kept locked until a level-up event: `supply` is how many CG supply boxes you'd
// open as each resource, `growth` how many growth sets of each size (one box of every resource apiece).
export type Counts = Record<Resource, Record<number, number>> & {
  challenger: Record<ChallengerOpen, number>
  supply: Record<Resource, number>
  growth: Record<number, number>
}

// Bounds for typed numbers. They are far past anything in the game, so they only stop junk (1e999,
// -5, 2.5) from reaching the sums.
export const MAX_LEVEL = 9999
export const MAX_BOXES = 1_000_000
export const MAX_STOCK = 1e13

// A typed number as a whole count: emptied (NaN), negative and fractional read as none or the floor,
// and infinity clamps.
export const wholeUpTo = (x: number, max: number) => Math.min(max, Math.max(0, Math.floor(x) || 0))

// A level is a whole number from 1; anything else reads as no level.
export const toLevel = (x: number) => wholeUpTo(x, MAX_LEVEL) || null

// After a field is left, show what the page kept (a typed -5 or 2.5 would otherwise stay on screen).
export const settle = (input: HTMLInputElement, kept: number | null) =>
  (input.value = kept ? String(kept) : '')

// localStorage can be full, blocked or hold anything, so reads and writes never throw.
export function readLocal(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export function saveLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // The scratchpad just won't persist.
  }
}

// Whatever was stored, as a valid Counts: junk entries count as none.
export function cleanCounts(raw: unknown): Counts {
  const out: Counts = {
    credits: {},
    battleData: {},
    coreDust: {},
    challenger: { battleData: 0, coreDust: 0 },
    supply: { credits: 0, battleData: 0, coreDust: 0 },
    growth: {},
  }
  const saved = raw as Counts | null
  for (const k of Object.keys(CHALLENGER) as ChallengerOpen[])
    out.challenger[k] = wholeUpTo(Number(saved?.challenger?.[k]), MAX_BOXES)
  for (const r of RESOURCES) {
    out.supply[r] = wholeUpTo(Number(saved?.supply?.[r]), MAX_BOXES)
    for (const h of HOURS) {
      const v = wholeUpTo(Number(saved?.[r]?.[h]), MAX_BOXES)
      if (v) out[r][h] = v
    }
  }
  for (const h of HOURS) {
    const v = wholeUpTo(Number(saved?.growth?.[h]), MAX_BOXES)
    if (v) out.growth[h] = v
  }
  return out
}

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
  // The date of the row synchroLevel came from, so the sim's pace can count from it.
  synchroDate: string | null
  // The newest snapshot that has all three currencies, and its date.
  stock: { date: string; have: Rates } | null
}

// Rows are appended, so the last one with a value is the newest.
export async function readLatest(api: SheetsApi): Promise<Latest> {
  const at = (h: string) => PROFILE_TAB.headers.indexOf(h)
  const rows = (await readTab(api, PROFILE_TAB)).slice(1).reverse()
  const num = (r: unknown[], h: string) => (r[at(h)] === '' ? NaN : Number(r[at(h)]))
  const newest = (h: string) => rows.find((r) => num(r, h) > 0)
  const level = (h: string) => {
    const r = newest(h)
    return r ? num(r, h) : null
  }
  const synchroRow = newest('synchroLevel')
  const full = rows.find((r) => RESOURCES.every((k) => num(r, k) >= 0))
  return {
    outpostLevel: level('outpostLevel'),
    synchroLevel: level('synchroLevel'),
    synchroDate: synchroRow ? cellToIsoDate(String(synchroRow[at('date')])) || null : null,
    stock: full
      ? {
          date: cellToIsoDate(String(full[at('date')])),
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

// What counts towards what you have; each step adds to the one before. One choice for the Total
// and the level-up sim, kept per device. The key predates the funds step, when it held true or false.
export const MODES = [
  { value: 'hand', label: 'In hand' },
  { value: 'boxes', label: '+ Boxes' },
  { value: 'funds', label: '+ Funds' },
] as const
export type Mode = (typeof MODES)[number]['value']
export const MODE_KEY = 'shiniri.outpost.useBoxes'
export function readMode(): Mode {
  const stored = readLocal(MODE_KEY)
  return MODES.find((m) => m.value === stored)?.value ?? (stored === true ? 'boxes' : 'hand')
}

export function total(rates: Rates, counts: Counts, resource: Resource): number {
  const challenger = resource === 'credits' ? 0 : counts.challenger[resource] * CHALLENGER[resource]
  return HOURS.reduce(
    (sum, h) => sum + boxValue(rates[resource], MAXED[resource], h) * (counts[resource][h] || 0),
    challenger,
  )
}

// The investment funds on their own: CG supply boxes opened as this resource, plus this resource's
// box from every growth set. Each is worth the matching regular box, so `total` doesn't include them.
export function fundsTotal(rates: Rates, counts: Counts, resource: Resource): number {
  const box = (hours: number) => boxValue(rates[resource], MAXED[resource], hours)
  return HOURS.reduce(
    (sum, h) => sum + box(h) * (counts.growth[h] || 0),
    box(SUPPLY_HOURS[resource]) * counts.supply[resource],
  )
}

// 1H boxes that cover a shortfall (rounded up); null when the shortfall is none or a 1H box is
// worth nothing at this level.
export function oneHourBoxes(short: number, rates: Rates, resource: Resource): number | null {
  const each = boxValue(rates[resource], MAXED[resource], 1)
  return short > 0 && each > 0 ? Math.ceil(short / each) : null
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
