import { EVENT_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import type { Columns } from '@/services/stats/facts'
import { inRange } from '@/services/stats/ranges'
import { addDays, cellGameDay } from '@/services/stats/rules'

export const MIN_WEEKDAY_PULLS = 100
export const FULL_STRENGTH_PULLS = 100

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const READS = [SOCIAL_TAB, EVENT_TAB, ORDINARY_TAB].map((tab) => ({
  tab,
  columns: ['date', 'pulls', 'totalSsr'],
}))

export type Day = { day: string; pulls: number; ssr: number }
export type Tally = { pulls: number; ssr: number; rate: number | null }
export type Weekday = Tally & { diff: number | null }
export type Grid = {
  year: string
  weeks: (Day | null)[][]
  months: { label: string; week: number }[]
}
export type Heatmap = {
  days: Day[]
  overall: Tally
  weekdays: Weekday[]
  // Weekday indexes (Monday 0) tied for the best rate, earliest first; null when none qualifies.
  best: number[] | null
  grids: Grid[]
}

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

// Monday is 0. Parsed as UTC, so the device timezone cannot shift it.
export const weekdayOf = (day: string) => (new Date(day).getUTCDay() + 6) % 7

const count = (cell: unknown) =>
  (typeof cell === 'number' || (typeof cell === 'string' && cell.trim() !== '')) &&
  Number.isFinite(Number(cell))
    ? Number(cell)
    : 0

const tally = (pulls: number, ssr: number): Tally => ({
  pulls,
  ssr,
  rate: pulls > 0 ? ssr / pulls : null,
})

function gridOf(year: string, byDay: Map<string, Day>): Grid {
  const first = `${year}-01-01`
  const lead = weekdayOf(first)
  const length = new Date(`${year}-12-31`).getTime() - new Date(first).getTime()
  const total = Math.round(length / 86_400_000) + 1
  const cells: (Day | null)[] = Array(lead).fill(null)
  for (let i = 0; i < total; i++) {
    const day = addDays(first, i)
    cells.push(byDay.get(day) ?? { day, pulls: 0, ssr: 0 })
  }
  while (cells.length % 7) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
  const months = MONTHS.map((label, m) => ({
    label,
    week: Math.floor((lead + dayOfYear(year, m)) / 7),
  }))
  return { year, weeks, months }
}

// Days from 1 Jan to the 1st of month `m` (0-based).
const dayOfYear = (year: string, m: number) =>
  Math.round((Date.UTC(Number(year), m, 1) - Date.UTC(Number(year), 0, 1)) / 86_400_000)

export function buildHeatmap(cols: Columns, range: string, today: string): Heatmap {
  const within = inRange(range, today)
  const byDay = new Map<string, Day>()
  for (const { tab } of READS) {
    const c = cols[tab.tab]
    ;(c?.date ?? []).forEach((cell, i) => {
      const day = cellGameDay(cell)
      if (!day || !within(cell)) return
      const at = byDay.get(day) ?? { day, pulls: 0, ssr: 0 }
      at.pulls += count(c!.pulls?.[i])
      at.ssr += count(c!.totalSsr?.[i])
      byDay.set(day, at)
    })
  }
  const days = [...byDay.values()]
    .filter((d) => d.pulls > 0)
    .sort((a, b) => a.day.localeCompare(b.day))
  for (const d of [...byDay.keys()]) if (!(byDay.get(d)!.pulls > 0)) byDay.delete(d)

  const sums = WEEKDAYS.map(() => ({ pulls: 0, ssr: 0 }))
  for (const d of days) {
    sums[weekdayOf(d.day)]!.pulls += d.pulls
    sums[weekdayOf(d.day)]!.ssr += d.ssr
  }
  const overall = tally(
    days.reduce((n, d) => n + d.pulls, 0),
    days.reduce((n, d) => n + d.ssr, 0),
  )
  const weekdays = sums.map((s) => {
    const t = tally(s.pulls, s.ssr)
    return { ...t, diff: t.rate !== null && overall.rate !== null ? t.rate - overall.rate : null }
  })

  const eligible = weekdays.flatMap((w, i) => (w.pulls >= MIN_WEEKDAY_PULLS ? [i] : []))
  // Rates compared by cross-multiplying, so a tie is exact.
  const beats = (a: number, b: number) =>
    weekdays[a]!.ssr * weekdays[b]!.pulls - weekdays[b]!.ssr * weekdays[a]!.pulls
  const top = eligible.reduce<number | undefined>(
    (t, i) => (t === undefined || beats(i, t) > 0 ? i : t),
    undefined,
  )
  const best = top === undefined ? null : eligible.filter((i) => beats(i, top) === 0)

  const years = [...new Set(days.map((d) => d.day.slice(0, 4)))].sort().reverse()
  return { days, overall, weekdays, best, grids: years.map((y) => gridOf(y, byDay)) }
}

export type Tone = { hue: 'better' | 'worse' | 'even'; strength: number }

// Hue: better or worse than the overall rate. Strength: how many pulls stand behind the day.
export function cellTone(cell: Day | null, overall: number | null): Tone | null {
  if (!cell || cell.pulls <= 0 || overall === null) return null
  const rate = cell.ssr / cell.pulls
  return {
    hue: rate > overall ? 'better' : rate < overall ? 'worse' : 'even',
    strength: Math.min(cell.pulls / FULL_STRENGTH_PULLS, 1),
  }
}
