import { formatDate } from '@/services/stats/format'
import { addDays, cellGameDay } from '@/services/stats/rules'

// Span logic shared by the Journal recap and the Gacha recap: Profile snapshots, the baseline and
// the span text. Both columns anchor on the latest snapshot, never on today.

export type Snapshot = Record<string, unknown> & { day: string }

export const blank = (cell: unknown) => cell === '' || cell === null || cell === undefined
export const num = (cell: unknown) =>
  blank(cell) || Number.isNaN(Number(cell)) ? null : Number(cell)

// Dated rows of one tab, as [game day, row index] for every row with a readable date.
export const datedRows = (cols: Record<string, unknown[]> | undefined) =>
  (cols?.date ?? []).flatMap((cell, i) => {
    const day = cellGameDay(cell)
    return day ? [{ day, i }] : []
  })

// The latest snapshot of each game day, oldest first, carrying only `columns`.
export function snapshots(
  cols: Record<string, unknown[]> | undefined,
  columns: string[],
): Snapshot[] {
  const byDay = new Map<string, Snapshot>()
  for (const { day, i } of datedRows(cols))
    byDay.set(day, { day, ...Object.fromEntries(columns.map((c) => [c, cols![c][i]])) })
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
}

// "3 to 10 Dec"; "28 Nov 2026 to 5 Dec 2026" across months (formatDate carries the year).
function spanText(from: string, to: string) {
  const [a, b] = [formatDate(from), formatDate(to)]
  if (from.slice(0, 7) === to.slice(0, 7)) return `${a.split(' ')[0]} to ${b}`
  return `${a} to ${b}`
}

export type Period = {
  base: Snapshot
  latest: Snapshot
  span: string // "3 to 10 Dec"; from the first snapshot when none is old enough
  inSpan: (day: string) => boolean // after the baseline day, up to the latest day
}

// `list` is snapshots() output with at least two entries.
export function period(list: Snapshot[], days: number): Period {
  const latest = list[list.length - 1]
  const cutoff = addDays(latest.day, -days)
  const older = list.filter((s) => s.day <= cutoff)
  const base = older.length ? older[older.length - 1] : list[0]
  return {
    base,
    latest,
    span: spanText(base.day, latest.day), // both ends, so the short history shows in the dates
    inSpan: (day) => day > base.day && day <= latest.day,
  }
}
