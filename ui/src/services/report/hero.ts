import { EVENT_TAB, MOLD_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import { tabTotal } from '@/services/report/pulls'
import type { GroupDef } from '@/services/report/types'
import { formatCount } from '@/services/stats/format'
import { inRange } from '@/services/stats/ranges'
import { cellGameDay } from '@/services/stats/rules'

const TABS = [SOCIAL_TAB, EVENT_TAB, ORDINARY_TAB, MOLD_TAB]
const reads = TABS.map((tab) => ({ tab, columns: ['date', 'pulls', 'totalSsr'] }))
type Cols = Record<string, Record<string, unknown[]>>
const total = (c: Cols, range: string, today: string, column: 'pulls' | 'totalSsr') =>
  TABS.reduce((n, tab) => n + tabTotal(tab, column)(c, range, today), 0)

// The strip above the groups: reads the pull tabs only.
export const HERO: GroupDef = {
  id: 'hero',
  title: 'Overview',
  blocks: [
    {
      lines: [
        {
          label: 'Pulls',
          run: { reads, compute: (c, r, t) => formatCount(total(c, r, t, 'pulls')) },
        },
        {
          label: 'SSRs',
          run: { reads, compute: (c, r, t) => formatCount(total(c, r, t, 'totalSsr')) },
        },
        {
          label: 'SSR rate',
          run: {
            reads,
            compute: (c, r, t) => {
              const pulls = total(c, r, t, 'pulls')
              return pulls ? `${((total(c, r, t, 'totalSsr') / pulls) * 100).toFixed(2)}%` : null
            },
          },
        },
        {
          label: 'Active pull days',
          run: {
            reads,
            compute: (c, r, t) => {
              const inside = inRange(r, t)
              const days = new Set<string>()
              for (const tab of TABS) {
                c[tab.tab].date.forEach((d, i) => {
                  const day = cellGameDay(d)
                  if (day && inside(d) && Number(c[tab.tab].pulls[i]) > 0) days.add(day)
                })
              }
              return formatCount(days.size)
            },
          },
        },
      ],
    },
  ],
}
