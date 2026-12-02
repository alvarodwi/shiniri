import { ALL_PULLS_TAB, EVENT_TAB, MOLD_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import type { GroupDef } from '@/services/report/types'
import { formatCount } from '@/services/stats/format'
import { inRange } from '@/services/stats/ranges'

type Cols = Record<string, Record<string, unknown[]>>

// Pulls and SSRs of one pull tab in the range; the hero strip adds these up too.
export const tabTotal =
  (tab: typeof SOCIAL_TAB, column: 'pulls' | 'totalSsr') =>
  (c: Cols, range: string, today: string) => {
    const inside = inRange(range, today)
    const t = c[tab.tab]
    return t[column].reduce<number>((n, v, i) => n + (inside(t.date[i]) ? Number(v) || 0 : 0), 0)
  }
const pullsFrom = (label: string, tab: typeof SOCIAL_TAB) => ({
  label,
  run: {
    reads: [{ tab, columns: ['date', 'pulls'] }],
    compute: (c: Cols, range: string, today: string) =>
      formatCount(tabTotal(tab, 'pulls')(c, range, today)),
  },
})

const COPY_SOURCES = ['Social', 'Event', 'Ordinary', 'Mold', 'Exchange', 'Extra']
const ALL = ALL_PULLS_TAB.tab
const copiesFrom = (source: string) => ({
  label: source,
  run: {
    reads: [{ tab: ALL_PULLS_TAB, columns: ['date', 'source'] }],
    compute: (c: Record<string, Record<string, unknown[]>>, range: string, today: string) => {
      const inside = inRange(range, today)
      return formatCount(
        c[ALL].source.filter((s, i) => String(s).trim() === source && inside(c[ALL].date[i]))
          .length,
      )
    },
  },
})

export const PULLS: GroupDef = {
  id: 'pulls',
  title: 'Pulls',
  blocks: [
    {
      title: 'Pulls by source',
      bar: true,
      total: 'sum',
      lines: [
        pullsFrom('Social', SOCIAL_TAB),
        pullsFrom('Event', EVENT_TAB),
        pullsFrom('Ordinary', ORDINARY_TAB),
        pullsFrom('Mold', MOLD_TAB),
      ],
    },
    {
      title: 'Copies gained by source',
      bar: true,
      total: 'sum',
      lines: COPY_SOURCES.map(copiesFrom),
    },
    {
      title: 'Rate-up chases',
      bar: true,
      total: 'sum',
      lines: [
        { label: 'Reached first copy', fact: 'event-chase-record', values: { goal: 'first copy' } },
        { label: 'Rescued', fact: 'pulls-rescued-chases' },
        { label: 'Failed', fact: 'event-failed-chases' },
      ],
    },
    {
      lines: [
        { label: 'Biggest pull day', fact: 'pulls-biggest-day' },
        { label: 'Overall luck', fact: 'pulls-vs-odds' },
        { label: 'Longest SSR wait', fact: 'pulls-longest-ssr-wait', values: { source: 'Event' } },
        { label: 'Longest dry run', fact: 'pulls-longest-dry-run', values: { source: 'Event' } },
        { label: 'Spooks', fact: 'event-spook-count', values: { rateUp: 'any rate-up' } },
        { label: 'Most frequent face', fact: 'pulls-frequent', values: { source: 'any source' } },
        { label: 'Sparks used', fact: 'pulls-sparks' },
        {
          label: 'Surprise packages',
          fact: 'pulls-surprise-packages',
          values: { source: 'Event' },
        },
      ],
    },
  ],
}
