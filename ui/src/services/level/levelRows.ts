import { LEVEL_MAX_JUMP, LEVEL_STEP } from '@/config/limits'
import { asText, cellToIsoDate } from '@/services/anomaly/anomalyRows'
import { rowsOf, type Table } from '@/services/sheets/tabReader'
import type { RowCell } from '@/services/sheets/tabWriter'

// The last row with a synchroLevel, as its level and date (ISO, or null). It must be a level: the
// writer appends below it, so the formula above the new rows would subtract against it.
export function lastLevel(t: Table | undefined): { level: number; date: string | null } | null {
  const last = rowsOf(t)
    .filter((r) => r.text('synchroLevel'))
    .at(-1)
  if (!last) return null
  const v = last.text('synchroLevel')
  if (!Number.isFinite(Number(v))) throw new Error(`LevelLog row ${last.i + 2} isn't a level: ${v}`)
  return { level: Number(v), date: cellToIsoDate(last.text('date')) || null }
}

// Every multiple of LEVEL_STEP above `last` up to `target`, or [] when `target` can't be logged.
// The jump cap also keeps a typo like 2250000 from building millions of steps on every keystroke.
export function levelSteps(last: number | null, target: number): number[] {
  if (!Number.isInteger(target) || target <= 0 || target % LEVEL_STEP) return []
  if (last === null) return [target]
  const first = (Math.floor(last / LEVEL_STEP) + 1) * LEVEL_STEP
  const count = (target - first) / LEVEL_STEP + 1
  if (count < 1 || count * LEVEL_STEP > LEVEL_MAX_JUMP) return []
  return Array.from({ length: count }, (_, i) => first + i * LEVEL_STEP)
}

// The levels one save can reach, lowest first. They are milestones even when `last` was typed by hand as
// something else.
export function levelChoices(last: number): number[] {
  const first = (Math.floor(last / LEVEL_STEP) + 1) * LEVEL_STEP
  return Array.from({ length: LEVEL_MAX_JUMP / LEVEL_STEP }, (_, i) => first + i * LEVEL_STEP)
}

// Days spent at row n's level before the next one; blank until the next row exists.
const daysElapsed = (n: number) => `=IF(B${n + 1}="","",B${n + 1}-B${n})`

// A jump writes one row per step on the same date; the note belongs to the level actually reached.
export const toRows = (steps: number[], date: string, note: string): RowCell[][] =>
  steps.map((level, i) => [
    level,
    date,
    daysElapsed,
    i === steps.length - 1 ? asText(note.trim()) : '',
  ])

export type LevelPoint = { date: string; level: number }

// One point per date, oldest first. A jump logs several levels on one date; the highest is where
// that day ended. Unreadable rows are skipped.
export function levelHistory(t: Table | undefined): LevelPoint[] {
  const byDate = new Map<string, number>()
  for (const r of rowsOf(t)) {
    const level = Number(r.text('synchroLevel'))
    const date = cellToIsoDate(r.text('date'))
    if (!r.text('synchroLevel') || !Number.isFinite(level) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      continue
    byDate.set(date, Math.max(byDate.get(date) ?? 0, level))
  }
  return [...byDate]
    .map(([date, level]) => ({ date, level }))
    .sort((x, y) => x.date.localeCompare(y.date))
}
