import type { TabSpec } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { columnLetter } from '@/services/sheets/tabWriter'
import { blank, cellGameDay } from '@/services/stats/rules'
import type { ReadCell } from '@/types/sheet'

// Every UI read of a logged tab goes through here: columns by header name, unformatted, padded.
// See docs/decisions/0025. Writes keep their own reads and the exact header check (tabWriter).

// One tab's cells below the header, by header name. Every column has the same length.
export type Table = Record<string, ReadCell[]>
// Tables by tab name.
export type Columns = Record<string, Table>
// `optional` columns read as blank when the tab has no such header; any other missing one throws.
export type TabRead = {
  tab: Pick<TabSpec, 'spreadsheetId' | 'tab'>
  columns: string[]
  optional?: string[]
}
// The sheet has no such header. Whoever keeps reads must forget this tab's, or a header fixed since is
// never seen.
export class MissingHeader extends Error {
  readonly tab: string
  constructor(tab: string, header: string) {
    super(`Tab ${tab} has no header "${header}".`)
    this.tab = tab
  }
}
// Fetches ranges of one spreadsheet, unformatted, in request order.
export type ReadRanges = (api: SheetsApi, id: string, ranges: string[]) => Promise<ReadCell[][][]>

const quoteTab = (tab: string) => `'${tab.replace(/'/g, "''")}'`

export const readRanges: ReadRanges = (api, id, ranges) =>
  api.batchGetValues
    ? api.batchGetValues(id, ranges, 'UNFORMATTED_VALUE')
    : Promise.all(ranges.map((r) => api.getValues(id, r, 'UNFORMATTED_VALUE')))

// An in-memory copy over readRanges, for callers that always read through the cache (Stats): one
// read per range for the copy's lifetime, which is one visit to a page. A failed read is evicted so a retry refetches.
export function memoRanges(): ReadRanges {
  const cache = new Map<string, Promise<ReadCell[][]>>()
  return (api, id, ranges) => {
    const missing = [...new Set(ranges)].filter((r) => !cache.has(`${id}!${r}`))
    if (missing.length) {
      const batch = readRanges(api, id, missing)
      missing.forEach((range, i) => {
        const key = `${id}!${range}`
        const hit = batch.then((all) => all[i] ?? [])
        cache.set(key, hit)
        hit.catch(() => cache.delete(key))
      })
    }
    return Promise.all(ranges.map((r) => cache.get(`${id}!${r}`)!))
  }
}

// Two requests per spreadsheet (the header rows, then the columns), because Sheets limits reads
// per minute. Sheets trims each column at its last filled cell; every tab comes back padded to its
// longest column, so a row index means the same row in every column.
export async function readTabs(
  api: SheetsApi,
  reads: TabRead[],
  read: ReadRanges = readRanges,
): Promise<Columns> {
  const out: Columns = {}
  const sheets = new Map<string, TabRead[]>()
  for (const r of reads)
    sheets.set(r.tab.spreadsheetId, [...(sheets.get(r.tab.spreadsheetId) ?? []), r])
  for (const [id, group] of sheets) {
    const headers = await read(
      api,
      id,
      group.map(({ tab }) => `${quoteTab(tab.tab)}!1:1`),
    )
    const named = group.flatMap(({ tab, columns, optional = [] }, r) => {
      const [header = []] = headers[r]
      return [...columns, ...optional].map((name) => {
        const i = header.indexOf(name)
        if (i < 0 && !optional.includes(name)) throw new MissingHeader(tab.tab, name)
        const letter = columnLetter(i + 1)
        return {
          tab: tab.tab,
          name,
          range: i < 0 ? null : `${quoteTab(tab.tab)}!${letter}:${letter}`,
        }
      })
    })
    const found = named.filter((n) => n.range !== null)
    const values = await read(
      api,
      id,
      found.map((n) => n.range!),
    )
    for (const { tab, name } of named) out[tab] = { ...out[tab], [name]: [] }
    found.forEach(({ tab, name }, i) => {
      out[tab][name] = values[i].slice(1).map((r) => r[0] ?? '')
    })
  }
  for (const table of Object.values(out)) {
    const length = Math.max(0, ...Object.values(table).map((c) => c.length))
    for (const column of Object.values(table)) while (column.length < length) column.push('')
  }
  return out
}

// --- Row view ----------------------------------------------------------------------------------

// A cell as trimmed text; blank reads as ''.
export const text = (cell: ReadCell) => String(cell ?? '').trim()
// A cell as a number; blank or not a number reads as null.
export const num = (cell: ReadCell) =>
  blank(cell) || Number.isNaN(Number(cell)) ? null : Number(cell)

// One row of a table. `i` indexes the table's columns (sheet row i + 2); `day` is the game day of
// the `date` column, or null. A column the read did not ask for reads as blank.
export type Row = {
  i: number
  day: string | null
  cell: (column: string) => ReadCell
  text: (column: string) => string
  num: (column: string) => number | null
}
export type DatedRow = Row & { day: string }

// Every row, in sheet order. Tolerates ragged columns, so hand-built tables work too.
export function rowsOf(table: Table | undefined): Row[] {
  const t = table ?? {}
  const length = Math.max(0, ...Object.values(t).map((c) => c.length))
  return Array.from({ length }, (_, i) => {
    const cell = (column: string) => t[column]?.[i] ?? ''
    return {
      i,
      day: cellGameDay(cell('date')),
      cell,
      text: (column) => text(cell(column)),
      num: (column) => num(cell(column)),
    }
  })
}

// The rows with a readable date, by game day then sheet order.
export const datedRows = (table: Table | undefined): DatedRow[] =>
  rowsOf(table)
    .filter((r): r is DatedRow => r.day !== null)
    .sort((a, b) => a.day.localeCompare(b.day) || a.i - b.i)

// The newest non-blank cell of `column`: rows are appended, so the last in sheet order.
export const latest = (rows: Row[], column: string): ReadCell =>
  rows
    .filter((r) => r.text(column) !== '')
    .at(-1)
    ?.cell(column) ?? null
