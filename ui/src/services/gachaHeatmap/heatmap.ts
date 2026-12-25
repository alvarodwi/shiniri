import { EVENT_TAB, MOLD_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import { ODDS } from '@/services/molds/moldRows'
import type { Columns } from '@/services/stats/facts'
import { inRange } from '@/services/stats/ranges'
import { addDays, cellGameDay } from '@/services/stats/rules'
import type { ReadCell } from '@/types/sheet'

export const MIN_WEEKDAY_PULLS = 100
export const FULL_STRENGTH_PULLS = 100
// Molds are opened in sessions of about 10, a few a week.
export const MIN_WEEKDAY_OPENS = 30
export const FULL_STRENGTH_OPENS = 10

export type Kind = 'pulls' | 'molds'
export const LIMITS: Record<Kind, { minWeekday: number; fullStrength: number }> = {
  pulls: { minWeekday: MIN_WEEKDAY_PULLS, fullStrength: FULL_STRENGTH_PULLS },
  molds: { minWeekday: MIN_WEEKDAY_OPENS, fullStrength: FULL_STRENGTH_OPENS },
}

// One narrowing per view. Pulls: a source tab. Molds: a group of mold types; Yellow is the retired
// HQ with the same odds, and the manufacturer molds share theirs.
export const ALL = 'all'
export const FILTERS: Record<Kind, { value: string; label: string }[]> = {
  pulls: [
    { value: ALL, label: 'All' },
    { value: 'social', label: 'Social' },
    { value: 'event', label: 'Event' },
    { value: 'ordinary', label: 'Ordinary' },
  ],
  molds: [
    { value: ALL, label: 'All' },
    { value: 'hq', label: 'HQ' },
    { value: 'purple', label: 'Purple' },
    { value: 'manufacturer', label: 'Manufacturer' },
  ],
}
const PULL_TAB: Record<string, typeof SOCIAL_TAB> = {
  social: SOCIAL_TAB,
  event: EVENT_TAB,
  ordinary: ORDINARY_TAB,
}
const moldGroup = (type: string) =>
  type === 'HQ Mold' || type === 'Yellow Mold'
    ? 'hq'
    : type === 'Purple Mold'
      ? 'purple'
      : 'manufacturer'

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const SOURCES: Record<Kind, (typeof SOCIAL_TAB)[]> = {
  pulls: [SOCIAL_TAB, EVENT_TAB, ORDINARY_TAB],
  molds: [MOLD_TAB],
}
// Both views read together, so one cached read serves the toggle.
export const READS = [...SOURCES.pulls, ...SOURCES.molds].map((tab) => ({
  tab,
  columns:
    tab === MOLD_TAB ? ['date', 'moldType', 'pulls', 'totalSsr'] : ['date', 'pulls', 'totalSsr'],
}))

// `pulls` is the count: pulls, or molds opened. `expected` is the SSR the odds give for it; the
// Molds view sets it, the Pulls view measures against its overall rate instead.
export type Day = { day: string; pulls: number; ssr: number; expected?: number }
export type Tally = { pulls: number; ssr: number; rate: number | null; expected?: number }
// diff: rate minus overall (Pulls), or SSR minus expected per open (Molds).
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
  // Weekday indexes (Monday 0) tied for the best diff, earliest first. Null unless two weekdays have
  // enough pulls and the best beats the overall rate (Molds: the odds).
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

const count = (cell: ReadCell) =>
  (typeof cell === 'number' || (typeof cell === 'string' && cell.trim() !== '')) &&
  Number.isFinite(Number(cell))
    ? Number(cell)
    : 0

const tally = (pulls: number, ssr: number): Tally => ({
  pulls,
  ssr,
  rate: pulls > 0 ? ssr / pulls : null,
})

// Days after `today` stay blank, so the current year's grid stops at today.
function gridOf(year: string, byDay: Map<string, Day>, today: string): Grid {
  const first = `${year}-01-01`
  const lead = weekdayOf(first)
  const length = new Date(`${year}-12-31`).getTime() - new Date(first).getTime()
  const total = Math.round(length / 86_400_000) + 1
  const cells: (Day | null)[] = Array(lead).fill(null)
  for (let i = 0; i < total; i++) {
    const day = addDays(first, i)
    cells.push(day > today ? null : (byDay.get(day) ?? { day, pulls: 0, ssr: 0 }))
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

export function buildHeatmap(
  cols: Columns,
  range: string,
  today: string,
  kind: Kind = 'pulls',
  filter: string = ALL,
): Heatmap {
  const within = inRange(range, today)
  const byDay = new Map<string, Day>()
  for (const tab of SOURCES[kind]) {
    if (kind === 'pulls' && filter !== ALL && PULL_TAB[filter] !== tab) continue
    const c = cols[tab.tab]
    ;(c?.date ?? []).forEach((cell, i) => {
      const day = cellGameDay(cell)
      if (!day || !within(cell)) return
      const opens = count(c.pulls?.[i])
      const at = byDay.get(day) ?? { day, pulls: 0, ssr: 0 }
      if (kind === 'molds') {
        // Perfect molds always hit and unknown types have no odds: neither says anything about luck.
        const odds = ODDS[c.moldType?.[i] as keyof typeof ODDS]
        if (typeof odds !== 'number' || odds >= 100) return
        if (filter !== ALL && moldGroup(String(c.moldType?.[i])) !== filter) return
        at.expected = (at.expected ?? 0) + (opens * odds) / 100
      }
      at.pulls += opens
      at.ssr += count(c.totalSsr?.[i])
      byDay.set(day, at)
    })
  }
  const days = [...byDay.values()]
    .filter((d) => d.pulls > 0)
    .sort((a, b) => a.day.localeCompare(b.day))
  for (const d of [...byDay.keys()]) if (!(byDay.get(d)!.pulls > 0)) byDay.delete(d)

  const sums = WEEKDAYS.map(() => ({ pulls: 0, ssr: 0, expected: 0 }))
  for (const d of days) {
    sums[weekdayOf(d.day)].pulls += d.pulls
    sums[weekdayOf(d.day)].ssr += d.ssr
    sums[weekdayOf(d.day)].expected += d.expected ?? 0
  }
  const tallyOf = (s: { pulls: number; ssr: number; expected: number }): Tally => ({
    ...tally(s.pulls, s.ssr),
    ...(kind === 'molds' && { expected: s.expected }),
  })
  const overall = tallyOf({
    pulls: days.reduce((n, d) => n + d.pulls, 0),
    ssr: days.reduce((n, d) => n + d.ssr, 0),
    expected: days.reduce((n, d) => n + (d.expected ?? 0), 0),
  })
  const weekdays = sums.map((s) => {
    const t = tallyOf(s)
    const diff =
      kind === 'molds'
        ? t.pulls > 0
          ? (t.ssr - s.expected) / t.pulls
          : null
        : t.rate !== null && overall.rate !== null
          ? t.rate - overall.rate
          : null
    return { ...t, diff }
  })

  const eligible = weekdays.flatMap((w, i) => (w.pulls >= LIMITS[kind].minWeekday ? [i] : []))
  // Pulls: rates compared by cross-multiplying, so a tie is exact. Molds: the expected SSR is
  // fractional, so diffs within a rounding error tie.
  const beats = (a: number, b: number) =>
    kind === 'molds'
      ? Math.abs(weekdays[a].diff! - weekdays[b].diff!) < 1e-9
        ? 0
        : weekdays[a].diff! - weekdays[b].diff!
      : weekdays[a].ssr * weekdays[b].pulls - weekdays[b].ssr * weekdays[a].pulls
  const top = eligible.reduce<number | undefined>(
    (t, i) => (t === undefined || beats(i, t) > 0 ? i : t),
    undefined,
  )
  // A lucky day has to beat at least one other weekday and the overall rate (Molds: the odds).
  const lucky = top !== undefined && eligible.length >= 2 && weekdays[top].diff! > 1e-9
  const best = lucky ? eligible.filter((i) => beats(i, top) === 0) : null

  const years = [...new Set(days.map((d) => d.day.slice(0, 4)))]
    .sort((a, b) => a.localeCompare(b))
    .reverse()
  return { days, overall, weekdays, best, grids: years.map((y) => gridOf(y, byDay, today)) }
}

export type Tone = { hue: 'better' | 'worse' | 'even'; strength: number }

// Hue: SSR above or below what the day should give: its own `expected` (Molds), else the overall
// rate times its pulls. Strength: how many pulls stand behind the day, full at `fullStrength`.
export function cellTone(
  cell: Day | null,
  overall: number | null,
  fullStrength = FULL_STRENGTH_PULLS,
): Tone | null {
  const expected = cell?.expected ?? (overall === null || !cell ? null : cell.pulls * overall)
  if (!cell || cell.pulls <= 0 || expected === null) return null
  const diff = cell.ssr - expected
  return {
    hue: diff > 1e-9 ? 'better' : diff < -1e-9 ? 'worse' : 'even',
    strength: Math.min(cell.pulls / fullStrength, 1),
  }
}
