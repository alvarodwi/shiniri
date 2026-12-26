import { rankScore } from '@/services/soloRaid/soloRaidRows'
import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'
import { WEAKNESSES } from '@/types/soloRaid'

// Raid Rush came out in 2026; earlier seasons stay out of its recap.
export const RUSH_FIRST_YEAR = 2026

// Seasons by attempt year (from 2026 on), years ascending and seasons oldest first. Undated rows belong to no year.
export function rushYears(records: SoloRecord[]): Map<number, SoloRecord[]> {
  const years = new Map<number, SoloRecord[]>()
  const sorted = [...records].sort((a, b) => a.season - b.season)
  for (const r of sorted) {
    const year = Number(r.month?.slice(0, 4))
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
  records.filter((r) => r.month === null).map((r) => r.season)

// The year's best season: any placement beats any %, then the lower one; a tie keeps the later season.
// Seasons still waiting for their rank don't count; null when none has one.
export function bestSeason(seasons: SoloRecord[]): SoloRecord | null {
  let best: { s: SoloRecord; score: number } | null = null
  for (const s of seasons) {
    if (!s.rank) continue
    const score = rankScore(s.rank)
    if (!best || score >= best.score) best = { s, score }
  }
  return best?.s ?? null
}

// A weakness typed by hand that isn't one of the game's five.
const unknown = (s: SoloRecord) =>
  !!s.weakness.trim() && !(WEAKNESSES as readonly string[]).includes(s.weakness.trim())
// Seasons whose weakness can't be told: the total leaves them out, so the page names them.
export const unknownWeakness = (seasons: SoloRecord[]): number[] =>
  seasons.filter(unknown).map((s) => s.season)

// The Raid Rush score: each weakness's best Solo Raid damage of the year, added up. Seasons with no
// known weakness or no readable damage don't count; weaknesses come in the game's order.
export function rushTotal(seasons: SoloRecord[]): { total: number; best: SoloRecord[] } {
  const best = new Map<string, { s: SoloRecord; dmg: number }>()
  for (const s of seasons) {
    const w = s.weakness.trim()
    const dmg = s.damage
    if (!w || unknown(s) || dmg === null) continue
    if (dmg > (best.get(w)?.dmg ?? 0)) best.set(w, { s, dmg })
  }
  const rank = (w: string) => (WEAKNESSES as readonly string[]).indexOf(w)
  const kept = [...best].sort(([a], [b]) => rank(a) - rank(b)).map(([, v]) => v)
  return { total: kept.reduce((sum, v) => sum + v.dmg, 0), best: kept.map((v) => v.s) }
}
