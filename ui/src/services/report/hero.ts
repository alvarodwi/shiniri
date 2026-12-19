import { PULL_TABS, tabTotal } from '@/services/report/pullTabs'
import type { GroupDef } from '@/services/report/types'
import type { Columns } from '@/services/stats/facts'
import { count } from '@/services/stats/rules'

const TABS = PULL_TABS
const reads = TABS.map((tab) => ({ tab, columns: ['date', 'pulls', 'totalSsr'] }))
const total = (c: Columns, range: string, today: string, column: 'pulls' | 'totalSsr') =>
  TABS.reduce((n, tab) => n + tabTotal(tab, column, c, range, today), 0)

// The strip above the groups: reads the pull tabs and Spending.
export const HERO: GroupDef = {
  id: 'hero',
  title: 'Overview',
  blocks: [
    {
      lines: [
        {
          label: 'Pulls',
          run: { reads, compute: (c, r, t) => count(total(c, r, t, 'pulls')) },
        },
        {
          label: 'SSRs',
          run: { reads, compute: (c, r, t) => count(total(c, r, t, 'totalSsr')) },
        },
        {
          label: 'SSR rate',
          run: {
            reads,
            compute: (c, r, t) => {
              const pulls = total(c, r, t, 'pulls')
              if (!pulls) return { answer: null }
              const rate = (total(c, r, t, 'totalSsr') / pulls) * 100
              return { answer: `${rate.toFixed(2)}%`, quantity: rate }
            },
          },
        },
        { label: 'Daily cost', fact: 'spending-daily' },
      ],
    },
  ],
}
