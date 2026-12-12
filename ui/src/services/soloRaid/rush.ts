import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'
import { cellGameDay } from '@/services/stats/rules'

// Raid Rush came out in 2026; earlier seasons stay out of its recap.
export const RUSH_FIRST_YEAR = 2026

// Seasons by attempt year (from 2026 on), years ascending and seasons oldest first. Undated rows belong to no year.
export function rushYears(records: SoloRecord[]): Map<number, SoloRecord[]> {
  const years = new Map<number, SoloRecord[]>()
  const sorted = [...records].sort((a, b) => a.season - b.season)
  for (const r of sorted) {
    const year = Number(cellGameDay(r.date)?.slice(0, 4))
    if (year >= RUSH_FIRST_YEAR) years.set(year, [...(years.get(year) ?? []), r])
  }
  return new Map([...years].sort(([a], [b]) => a - b))
}

// The year Rush opens on: today's when it has data, else the latest one.
export function rushYear(years: number[], today: string): number | null {
  const now = Number(today.slice(0, 4))
  return years.includes(now) ? now : (years.at(-1) ?? null)
}
