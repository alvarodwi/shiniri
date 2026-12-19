import type { SheetsApi } from '@/services/google/sheetsApi'
import type { Block, BlockResult, GroupDef, Line, Row } from '@/services/report/types'
import type { TabRead } from '@/services/sheets/tabReader'
import { FACTS } from '@/services/stats/facts'
import type { Columns, Fact, Filter } from '@/services/stats/facts'
import { formatCount } from '@/services/stats/format'
import { ANY_PERIOD } from '@/services/stats/ranges'

export const ALL_TIME = 'All time'
const FIRST_YEAR = 2022

export const periodOptions = (today: string) => {
  const last = Number(today.slice(0, 4))
  return [ALL_TIME, ...Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => String(last - i))]
}

const filterOf = (fact: Fact, id: string): Filter | undefined =>
  fact.filters?.find((f) => f.id === id)

// What a bar, a rank or a sum reads: no answer is 0, an answer without a quantity is a bug.
const need = (r: Row) => {
  if (r.value === null) return 0
  if (r.quantity === undefined) throw new Error(`Report line "${r.label}" has no quantity.`)
  return r.quantity
}
const summed = (label: string, n: number): Row => ({ label, value: formatCount(n), quantity: n })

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
    return { said: line.run.compute(cols, rangeOf(year), today), dated: !line.run.undated }
  const fact = factOf(line.fact!)
  const period = periodValues(fact, year)
  return {
    said: fact.compute(cols, { ...line.values, ...extra, ...period }, today),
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
  const out: Row = { label, value: pick.said.answer }
  if (pick.said.quantity !== undefined) out.quantity = pick.said.quantity
  if (!pick.dated) out.undated = true
  else if (year && line.run?.note) out.sub = line.run.note(cols, rangeOf(year), today) ?? undefined
  else if (year) out.all = ask(line, cols, extra, undefined, today).said.answer
  return out
}

// A multi-row run: each row gets its all-time value under a year, matched by label.
function runRows(line: Line, cols: Columns, year: string | undefined, today: string): Row[] {
  const { rows } = line.runRows!
  const all = year ? new Map(rows(cols, ANY_PERIOD, today).map((r) => [r.label, r.answer])) : null
  return rows(cols, rangeOf(year), today).map(({ label, answer, quantity }) => ({
    label,
    value: answer,
    ...(quantity !== undefined ? { quantity } : {}),
    ...(all ? { all: all.get(label) ?? '0' } : {}),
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
  const ranked = [...rows].sort((a, b) => need(b) - need(a))
  const rest = ranked.slice(line.top).reduce((n, r) => n + need(r), 0)
  return [...ranked.slice(0, line.top), ...(rest ? [summed('Others', rest)] : [])]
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
  const sum = rows.reduce((n, r) => n + need(r), 0)
  if (sum === 0) return { ...out, rows: [] } // "Nothing logged"
  for (const r of rows) r.share = need(r) / sum
  if (block.total === 'sum') out.total = summed('Total', sum)
  else if (block.total) out.total = row(block.total, 'Total', load(block.total), {}, year, today)
  return out
}

// Loads every column the group reads in one pass (the loader batches and caches), then builds it.
export async function computeGroup(
  group: GroupDef,
  load: (api: SheetsApi, fact: { reads: TabRead[] }) => Promise<Columns>,
  api: SheetsApi,
  year: string | undefined,
  today: string,
): Promise<BlockResult[]> {
  const all = group.blocks.flatMap((b) => [
    ...b.lines,
    ...(typeof b.total === 'object' ? [b.total] : []),
  ])
  const cols = await load(api, {
    reads: all.flatMap((l) => (l.run ?? l.runRows)?.reads ?? factOf(l.fact!).reads),
  })
  return group.blocks
    .map((b) => build(b, () => cols, year, today))
    .filter((b) => b.rows.length > 0 || b.bar)
}

// A group with nothing in it reads "Nothing logged". A text row without a quantity is something.
export const isNothing = (blocks: BlockResult[]) =>
  blocks.every((b) => b.rows.every((r) => r.value === null || r.quantity === 0))
