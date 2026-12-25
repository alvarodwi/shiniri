import type { ReadCell } from '@/types/sheet'
// Test helper: a table (columns by name) from rows in header order, e.g.
// table('date pulls', [[45992, 10], [45993, 1]]).
export const table = (headers: string, rows: ReadCell[][]): Record<string, ReadCell[]> =>
  Object.fromEntries(headers.split(' ').map((h, i) => [h, rows.map((r) => r[i])]))

// Test helper for range-keyed fake APIs: an exact key wins; otherwise a header row ('T'!1:1) or a
// column ('T'!C:C) is cut from the whole-tab entry 'T'!A1:<col>, as the real API would return it.
export function readFake<T>(values: Record<string, T[][]>, range: string): T[][] {
  if (values[range]) return values[range]
  const m = /^('(?:[^']|'')+')!(?:1:1|([A-Z]+):\2)$/.exec(range)
  const whole = m && Object.entries(values).find(([k]) => new RegExp(`^${m[1]}!A1:[A-Z]+$`).test(k))
  if (!whole) return []
  const rows = whole[1]
  if (!m[2]) return rows.slice(0, 1)
  const c = [...m[2]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
  const col = rows.map((r) => (r[c] === undefined || r[c] === '' ? [] : [r[c]]))
  while (col.length && !col.at(-1)!.length) col.pop()
  return col
}
