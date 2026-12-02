import type { SheetsApi } from '@/services/google/sheetsApi'
import type { Block, BlockResult, GroupDef, Line, Row } from '@/services/report/types'
import { FACTS } from '@/services/stats/facts'
import type { Columns, Fact, Filter } from '@/services/stats/facts'
import type { createLoader } from '@/services/stats/loader'
import { ANY_PERIOD } from '@/services/stats/ranges'

export const ALL_TIME = 'All time'
const FIRST_YEAR = 2022

export const periodOptions = (today: string) => {
  const last = Number(today.slice(0, 4))
  return [ALL_TIME, ...Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => String(last - i))]
}

const filterOf = (fact: Fact, id: string): Filter | undefined =>
  fact.filters?.find((f) => f.id === id)

// The first number in an answer, commas dropped: "Rp482,333 ($29.97)" is 482333.
export const num = (answer: string | null) => {
  const m = answer?.replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

const factOf = (id: string) => {
  const fact = FACTS.find((f) => f.id === id)
  if (!fact) throw new Error(`Report line names unknown fact "${id}".`)
  return fact
}

const rangeOf = (year: string | undefined) => (year ? `in ${year}` : ANY_PERIOD)

// Period value: `in <year>` through `range`, or the season filter's own word for it.
function periodValues(fact: Fact, year: string | undefined): Record<string, string> {
  if (filterOf(fact, 'range')) return { range: rangeOf(year) }
  if (filterOf(fact, 'season')) return { season: year ? `seasons in ${year}` : 'any season' }
  return {}
}

function ask(
  line: Line,
  cols: Columns,
  extra: Record<string, string>,
  year: string | undefined,
  today: string,
) {
  if (line.run)
    return { value: line.run.compute(cols, rangeOf(year), today), dated: !line.run.undated }
  const fact = factOf(line.fact!)
  const period = periodValues(fact, year)
  return {
    value: fact.compute(cols, { ...line.values, ...extra, ...period }, today),
    dated: Object.keys(period).length > 0,
  }
}

function row(
  line: Line,
  label: string,
  cols: Columns,
  extra: Record<string, string>,
  year: string | undefined,
  today: string,
): Row {
  const pick = ask(line, cols, extra, year, today)
  const out: Row = { label, value: pick.value }
  if (!pick.dated) out.undated = true
  else if (year && line.run?.note) out.sub = line.run.note(cols, rangeOf(year), today) ?? undefined
  else if (year) out.all = ask(line, cols, extra, undefined, today).value
  return out
}

// A multi-row run: each row gets its all-time value under a year, matched by label.
function runRows(line: Line, cols: Columns, year: string | undefined, today: string): Row[] {
  const { rows } = line.runRows!
  const all = year ? new Map(rows(cols, ANY_PERIOD, today).map((r) => [r.label, r.value])) : null
  return rows(cols, rangeOf(year), today).map((r) => ({
    ...r,
    ...(all ? { all: all.get(r.label) ?? '0' } : {}),
  }))
}

function expand(line: Line, cols: Columns, year: string | undefined, today: string): Row[] {
  const fact = factOf(line.fact!)
  const filter = filterOf(fact, line.each!)!
  const options = (
    typeof filter.options === 'function' ? filter.options(cols) : filter.options
  ).filter((o) => !o.startsWith('any'))
  const rows = options.map((o) => row(line, o, cols, { [line.each!]: o }, year, today))
  if (!line.top) return rows
  const ranked = [...rows].sort((a, b) => (num(b.value) ?? 0) - (num(a.value) ?? 0))
  const rest = ranked.slice(line.top).reduce((n, r) => n + (num(r.value) ?? 0), 0)
  return [...ranked.slice(0, line.top), ...(rest ? [{ label: 'Others', value: String(rest) }] : [])]
}

function build(
  block: Block,
  load: (line: Line) => Columns,
  year: string | undefined,
  today: string,
): BlockResult {
  const rows = block.lines.flatMap((line) =>
    line.runRows
      ? runRows(line, load(line), year, today)
      : line.each
        ? expand(line, load(line), year, today)
        : [row(line, line.label, load(line), {}, year, today)],
  )
  const out: BlockResult = { title: block.title, bar: !!block.bar, rows }
  if (!block.bar) return out
  const sum = rows.reduce((n, r) => n + (num(r.value) ?? 0), 0)
  if (sum === 0) return { ...out, rows: [] } // "Nothing logged"
  for (const r of rows) r.share = (num(r.value) ?? 0) / sum
  if (block.total === 'sum') out.total = { label: 'Total', value: String(sum) }
  else if (block.total) out.total = row(block.total, 'Total', load(block.total), {}, year, today)
  return out
}

// Loads every column the group reads (the loader caches, so a repeat costs nothing), then builds it.
export async function computeGroup(
  group: GroupDef,
  load: ReturnType<typeof createLoader>,
  api: SheetsApi,
  year: string | undefined,
  today: string,
): Promise<BlockResult[]> {
  const cache = new Map<Line, Columns>()
  const all = group.blocks.flatMap((b) => [
    ...b.lines,
    ...(typeof b.total === 'object' ? [b.total] : []),
  ])
  for (const line of all) {
    cache.set(
      line,
      await load(api, { reads: (line.run ?? line.runRows)?.reads ?? factOf(line.fact!).reads }),
    )
  }
  return group.blocks
    .map((b) => build(b, (l) => cache.get(l)!, year, today))
    .filter((b) => b.rows.length > 0 || b.bar)
}

// A group with nothing in it reads "Nothing logged".
export const isNothing = (blocks: BlockResult[]) =>
  blocks.every((b) => b.rows.every((r) => r.value === null || num(r.value) === 0))
