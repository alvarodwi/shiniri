import { FRAME_CUTOFFS, parseDamage, parseRank } from '@/services/soloRaid/soloRaidRows'
import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'
import { MONTHS } from '@/services/stats/format'
import { cellGameDay } from '@/services/stats/rules'
import { WEAKNESSES } from '@/types/soloRaid'

// Raid Rush came out in 2026; earlier seasons stay out of its recap.
export const RUSH_FIRST_YEAR = 2026

// A record's month as YYYY-MM. The sheet formats column B as a month ("November 2026"), so the
// formatted read is month text; an ISO day (mock data, a hand-typed cell) works too.
export function recordMonth(date: string): string | null {
  const day = cellGameDay(date)
  if (day) return day.slice(0, 7)
  const [, name, year] = date.trim().match(/^([A-Za-z]+)\.? (\d{4})$/) ?? []
  const i = MONTHS.findIndex((m) => m.toLowerCase() === name?.slice(0, 3).toLowerCase())
  return i < 0 ? null : `${year}-${String(i + 1).padStart(2, '0')}`
}

// Seasons by attempt year (from 2026 on), years ascending and seasons oldest first. Undated rows belong to no year.
export function rushYears(records: SoloRecord[]): Map<number, SoloRecord[]> {
  const years = new Map<number, SoloRecord[]>()
  const sorted = [...records].sort((a, b) => a.season - b.season)
  for (const r of sorted) {
    const year = Number(recordMonth(r.date)?.slice(0, 4))
    if (year >= RUSH_FIRST_YEAR) years.set(year, [...(years.get(year) ?? []), r])
  }
  return new Map([...years].sort(([a], [b]) => a - b))
}

// The year Rush opens on: the latest with a ranked season, so January's lone pending season doesn't
// hide last year's recap; else the latest year at all.
export function rushYear(byYear: Map<number, SoloRecord[]>): number | null {
  const years = [...byYear.keys()]
  return years.filter((y) => bestSeason(byYear.get(y)!) !== null).at(-1) ?? years.at(-1) ?? null
}

// Seasons whose column B month can't be read: no year can hold them, so the page names them.
export const unreadableSeasons = (records: SoloRecord[]): number[] =>
  records.filter((r) => recordMonth(r.date) === null).map((r) => r.season)

// The year's best season: any placement beats any %, then the lower one; a tie keeps the later season.
// Seasons still waiting for their rank don't count; null when none has one.
export function bestSeason(seasons: SoloRecord[]): SoloRecord | null {
  let best: { s: SoloRecord; key: number } | null = null
  for (const s of seasons) {
    const r = parseRank(s.rank)
    if (!r) continue
    const key = r.place !== undefined ? r.place - 1e6 : r.pct
    if (!best || key <= best.key) best = { s, key }
  }
  return best?.s ?? null
}

// The frame tier a rank earns (FRAME_CUTOFFS): 3 within the top 3%, 2 within 10%, else 1.
export function frameTier(rank: string): number | null {
  const r = parseRank(rank)
  if (!r) return null
  return 3 - FRAME_CUTOFFS.filter((cut) => r.place === undefined && r.pct > cut).length
}

// The Raid Rush score: each weakness's best Solo Raid damage of the year, added up. Seasons with no
// weakness or no readable damage don't count; weaknesses come in the game's order.
export function rushTotal(seasons: SoloRecord[]): { total: number; best: SoloRecord[] } {
  const best = new Map<string, { s: SoloRecord; dmg: number }>()
  for (const s of seasons) {
    const w = s.weakness.trim()
    const dmg = parseDamage(s.damage)
    if (!w || dmg === null) continue
    if (dmg > (best.get(w)?.dmg ?? 0)) best.set(w, { s, dmg })
  }
  const rank = (w: string) => {
    const i = (WEAKNESSES as readonly string[]).indexOf(w)
    return i < 0 ? Infinity : i
  }
  const kept = [...best].sort(([a], [b]) => rank(a) - rank(b)).map(([, v]) => v)
  return { total: kept.reduce((sum, v) => sum + v.dmg, 0), best: kept.map((v) => v.s) }
}
