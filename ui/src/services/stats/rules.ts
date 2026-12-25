import { NIKKE_DATABASE_TAB } from '@/config/sheets'
import { SHEETS_EPOCH, cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { Answer, Columns } from '@/services/stats/facts'
import { formatCount, formatDate, formatPlural } from '@/services/stats/format'
import type { ReadCell } from '@/types/sheet'
import { gameDay } from '@/utils/gameDay'

// Rules that recur across facts.

export const blank = (cell: unknown) => cell === '' || cell === null || cell === undefined

// A hand-filled TRUE/FALSE cell, e.g. NikkeDatabase's `limited`.
export const flagged = (cell: ReadCell) => String(cell).trim().toUpperCase() === 'TRUE'

// A fact's answer with the rows it came from and the items tied with it.
export const reply = (answer: string | null, rows: string[] = [], tied: string[] = []): Answer => ({
  answer,
  breakdown: { tied, rows },
})

// A count answer and its quantity.
export const count = (n: number, rows: string[] = [], tied: string[] = []): Answer => ({
  ...reply(formatCount(n), rows, tied),
  quantity: n,
})

// One breakdown line: its parts joined by " · ", blanks dropped.
export const entry = (...parts: unknown[]) =>
  parts.filter((p) => !blank(p) && p !== false).join(' · ')

// A raw date cell as a breakdown line writes it.
export function cellDate(cell: ReadCell) {
  const day = cellGameDay(cell)
  return day ? formatDate(day) : 'undated'
}

// Lines newest first by their date cells; within a day, the later row first.
export const newestFirst = (pairs: [date: ReadCell, line: string][]) =>
  [...pairs]
    .reverse()
    .sort(([a], [b]) => (cellGameDay(b) ?? '').localeCompare(cellGameDay(a) ?? ''))
    .map(([, line]) => line)

// Every item with the highest score, in the order given. Negate for lowest.
export function allMax<T>(items: T[], score: (item: T) => number): T[] {
  let top = Number.NaN
  let out: T[] = []
  for (const item of items) {
    const s = score(item)
    if (!out.length || s > top) [top, out] = [s, [item]]
    else if (s === top) out.push(item)
  }
  return out
}

// Highest score; a tie goes to the earliest item, so pass items in row order. Negate for lowest.
export const firstMax = <T>(items: T[], score: (item: T) => number): T | undefined =>
  allMax(items, score)[0]

// Best first; equal scores keep their order.
export const byScore = <T>(items: T[], score: (item: T) => number) =>
  [...items].sort((a, b) => score(b) - score(a))

// The tied lines: every top item, the named winner first; empty without a tie.
export function tiedLines<T>(items: T[], score: (item: T) => number, line: (item: T) => string) {
  const top = allMax(items, score)
  return top.length > 1 ? top.map(line) : []
}

// The highest-scoring item, named by `say` (else its line); every item as a row, best first.
export function best<T>(
  items: T[],
  score: (item: T) => number,
  line: (item: T) => string,
  say: (item: T) => string | null = line,
): Answer {
  const top = firstMax(items, score)
  if (top === undefined) return reply(null)
  return reply(say(top), byScore(items, score).map(line), tiedLines(items, score, line))
}

// "Tetra, 14 drops": the most frequent non-blank cell; no answer when all are blank.
export function topWithCount(cells: ReadCell[], unit: string, plural?: string): Answer {
  const counts = new Map<string, number>()
  for (const c of cells) if (!blank(c)) counts.set(String(c), (counts.get(String(c)) ?? 0) + 1)
  return best(
    [...counts],
    ([, n]) => n,
    ([name, n]) => `${name}, ${formatPlural(n, unit, plural)}`,
  )
}

// The instant of a raw WIB timestamp cell (text, or a serial with a time); NaN for anything else,
// a plain date included.
export function cellTime(cell: ReadCell): number {
  if (typeof cell === 'number' && !Number.isInteger(cell))
    return SHEETS_EPOCH + Math.round(cell * 86_400) * 1000 - 7 * 3_600_000
  const [, day, time] =
    String(cell ?? '')
      .trim()
      .match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}(?::\d{2})?)$/) ?? []
  return day ? Date.parse(`${day}T${time}+07:00`) : Number.NaN // a hand-typed "25:00" is NaN too
}

// The game day of a raw date cell. A plain date (text or serial) already is one; a WIB timestamp is
// converted. Anything else is null.
export function cellGameDay(cell: ReadCell): string | null {
  if (blank(cell)) return null
  const at = cellTime(cell)
  if (!Number.isNaN(at)) return gameDay(new Date(at))
  if (typeof cell === 'number' && !Number.isInteger(cell)) return null
  return cellToIsoDate(String(cell)).match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? null
}

// [day, row indexes] per game day, oldest first, so ties between days go to the earliest.
export function groupByGameDay(cells: ReadCell[]): [string, number[]][] {
  const days = new Map<string, number[]>()
  cells.forEach((cell, i) => {
    const day = cellGameDay(cell)
    if (!day) return
    const rows = days.get(day)
    if (rows) rows.push(i)
    else days.set(day, [i])
  })
  return [...days].sort(([a], [b]) => a.localeCompare(b))
}

const DAY = 86_400_000
export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)

// Each day's step to the next, the last one running to today.
export const gapsBetween = (days: string[], today: string) =>
  days.map((from, i) => {
    const to = days[i + 1] ?? today
    return { from, to, n: daysBetween(from, to) }
  })

// "31 days, from 1 Jan 2026": the widest step between days, the one still running included.
export const longestGap = (days: string[], today: string) =>
  best(
    gapsBetween(days, today),
    (g) => g.n,
    (g) => `${formatPlural(g.n, 'day')}, from ${formatDate(g.from)}`,
  )

// "6 days, from 3 Oct 2023": the longest run of consecutive calendar dates that match.
export function streak<T extends { day: string }>(list: T[], match: (d: T) => boolean): Answer {
  const streaks: { from: string; length: number }[] = []
  let next = Number.NaN // the date that would extend the current streak
  for (const d of list) {
    if (!match(d)) continue
    const at = Date.parse(d.day)
    if (at === next) streaks[streaks.length - 1].length++
    else streaks.push({ from: d.day, length: 1 })
    next = at + DAY
  }
  return best(
    streaks,
    (s) => s.length,
    (s) => `${formatPlural(s.length, 'day')}, from ${formatDate(s.from)}`,
  )
}

export function median(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export const sum = <T>(list: T[], of: (item: T) => number) =>
  list.reduce((n, item) => n + of(item), 0)

// Back-to-back items that match, as the amounts they add up to and the day each run started. A
// non-match ends a run; the last one is the run still going.
export function runs<T extends { day: string }>(
  list: T[],
  match: (item: T) => boolean,
  amount: (item: T) => number,
) {
  const out = [{ day: '', n: 0 }]
  for (const item of list) {
    const run = out[out.length - 1]
    if (!match(item)) out.push({ day: '', n: 0 })
    else {
      run.day ||= item.day
      run.n += amount(item)
    }
  }
  return out
}

// "300 (1 Jan 2026)": the highest `n` with what it was; a highest of 0 is just "0", with no rows.
export function most<T extends { n: number }>(list: T[], name: (item: T) => string): Answer {
  if (!list.length) return reply(null)
  const counted = list.filter((x) => x.n)
  if (!counted.length) return count(0)
  return best(
    counted,
    (x) => x.n,
    (x) => `${formatCount(x.n)} (${name(x)})`,
  )
}

// How many of the non-limited SSRs, overspec included, `got` never names, with their names as rows;
// no answer for an empty pool.
export function missingFromPool(cols: Columns, got: string[]): Answer {
  const db = cols[NIKKE_DATABASE_TAB.tab]
  const pool = db.nikke.filter(
    (name, i) => name && db.rarity[i] === 'SSR' && !flagged(db.limited[i]),
  )
  if (!pool.length) return reply(null)
  const have = new Set(got)
  const missing = pool.map(String).filter((n) => !have.has(n))
  return reply(formatCount(missing.length), missing)
}

// The NikkeDatabase names whose `column` is TRUE.
export const namesWhere = (cols: Columns, column: string) => {
  const db = cols[NIKKE_DATABASE_TAB.tab]
  return new Set(db.nikke.filter((_, i) => flagged(db[column][i])).map(String))
}
