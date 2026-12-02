import type { Answer, Columns, Fact, Values } from '@/services/stats/facts'

// A report line asks one fact (or one custom `run`) for the period's value. `values` fix the fact's
// other filters; the period goes in as `range` (or `season` for union raid facts). `each` turns the
// line into a breakdown: one row per option of that filter, `top` keeps the biggest N and sums the rest.
export type Line = {
  label: string
  fact?: string
  values?: Values
  each?: string
  top?: number
  run?: { reads: Fact['reads']; compute: (cols: Columns, range: string, today: string) => Answer }
}

// bar: rows are shares of one total. total: 'sum' adds the rows; a line asks a fact instead (money).
export type Block = { title?: string; bar?: boolean; total?: 'sum' | Line; lines: Line[] }
export type GroupDef = { id: string; title: string; blocks: Block[] }

// all: the all-time value, shown muted under a period value. undated: the fact has no period.
export type Row = { label: string; value: Answer; all?: Answer; undated?: boolean; share?: number }
export type BlockResult = { title?: string; bar: boolean; rows: Row[]; total?: Row }
