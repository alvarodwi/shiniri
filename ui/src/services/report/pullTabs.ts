import { EVENT_TAB, MOLD_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import type { Columns } from '@/services/stats/facts'
import { inRange } from '@/services/stats/ranges'

// The four tabs a pull session is logged in; the Pulls group and the hero strip both add them up.
export const PULL_TABS: TabSpec[] = [SOCIAL_TAB, EVENT_TAB, ORDINARY_TAB, MOLD_TAB]

// The sum of one column of a pull tab over the rows inside the range.
export const tabTotal = (
  tab: TabSpec,
  column: 'pulls' | 'totalSsr',
  c: Columns,
  range: string,
  today: string,
) => {
  const inside = inRange(range, today)
  const t = c[tab.tab]
  return t[column].reduce<number>((n, v, i) => n + (inside(t.date[i]) ? Number(v) || 0 : 0), 0)
}
