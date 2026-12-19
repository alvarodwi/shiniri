import type { Answer, Columns, Fact, Values } from '@/services/stats/facts'

// A fact's answer line and its quantity only: the report shows no breakdown.
export type Said = Pick<Answer, 'answer' | 'quantity'>

// A report line asks one fact (or one custom `run`) for the period's value. `values` fix the fact's
// other filters; the period goes in as `range` (or `season` for union raid facts). `each` turns the
// line into a breakdown: one row per option of that filter, `top` keeps the biggest N and sums the rest.
// A `run` is for what no fact reduces to a period value; `undated` says it ignores the period, `note`
// writes its own muted sub-line under a year, and `rows` (instead of `compute`) makes several rows.
export type Run = {
  reads: Fact['reads']
  compute: (cols: Columns, range: string, today: string) => Said
  note?: (cols: Columns, range: string, today: string) => string | null
  undated?: boolean
}
export type RowsRun = {
  reads: Fact['reads']
  rows: (cols: Columns, range: string, today: string) => ({ label: string } & Said)[]
}
export type Line = {
  label: string
  fact?: string
  values?: Values
  each?: string
  top?: number
  run?: Run
  runRows?: RowsRun
}

// bar: rows are shares of one total. total: 'sum' adds the rows; a line asks a fact instead (money).
export type Block = { title?: string; bar?: boolean; total?: 'sum' | Line; lines: Line[] }
export type GroupDef = { id: string; title: string; blocks: Block[] }

// all: the all-time value, shown muted under a period value. sub: a line's own muted text instead.
// undated: the line has no period. quantity: what bars, ranks and sums read; value is only shown.
export type Row = {
  label: string
  value: string | null
  quantity?: number
  all?: string | null
  sub?: string
  undated?: boolean
  share?: number
}
export type BlockResult = { title?: string; bar: boolean; rows: Row[]; total?: Row }
