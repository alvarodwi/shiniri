import { ALL_PULLS_TAB } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import { PULL_TABS, tabTotal } from '@/services/report/pullTabs'
import type { GroupDef, Line } from '@/services/report/types'
import { chasing } from '@/services/stats/eventFacts'
import { FACTS } from '@/services/stats/facts'
import type { Columns } from '@/services/stats/facts'
import { formatCount } from '@/services/stats/format'
import { inRange } from '@/services/stats/ranges'
import { cellGameDay } from '@/services/stats/rules'

const COPY_SOURCES = ['Social', 'Event', 'Ordinary', 'Mold', 'Exchange', 'Extra']
const ALL = ALL_PULLS_TAB.tab

const pullsFrom = (tab: TabSpec): Line => ({
  label: tab.tab,
  run: {
    reads: [{ tab, columns: ['date', 'pulls'] }],
    compute: (c, range, today) => formatCount(tabTotal(tab, 'pulls', c, range, today)),
  },
})

const copiesFrom = (source: string): Line => ({
  label: source,
  run: {
    reads: [{ tab: ALL_PULLS_TAB, columns: ['date', 'source'] }],
    compute: (c, range, today) => {
      const inside = inRange(range, today)
      return formatCount(
        c[ALL].source.filter((s, i) => String(s).trim() === source && inside(c[ALL].date[i]))
          .length,
      )
    },
  },
})

// Chases split three ways that never overlap: won (got the rate-up in its own pulls), rescued (never
// got it there, then mileage or free pulls did) and failed (never got it at all). The facts count
// failed as "never from pulls" and rescued as a part of those, so failed here is the difference.
const factReads = (id: string) => FACTS.find((f) => f.id === id)!.reads
const factCount = (id: string, c: Columns, range: string, today: string) =>
  Number(
    FACTS.find((f) => f.id === id)!
      .compute(c, { range }, today)
      .answer?.replace(/,/g, '') ?? 0,
  )
const CHASE_READS = [...factReads('event-failed-chases'), ...factReads('pulls-rescued-chases')]
const chase = (
  label: string,
  count: (c: Columns, range: string, today: string) => number,
): Line => ({
  label,
  run: { reads: CHASE_READS, compute: (c, range, today) => formatCount(count(c, range, today)) },
})
const neverFromPulls = (c: Columns, range: string, today: string) =>
  factCount('event-failed-chases', c, range, today)
const rescued = (c: Columns, range: string, today: string) =>
  factCount('pulls-rescued-chases', c, range, today)

export const PULLS: GroupDef = {
  id: 'pulls',
  title: 'Pulls',
  blocks: [
    { title: 'Pulls by source', bar: true, total: 'sum', lines: PULL_TABS.map(pullsFrom) },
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
        chase(
          'Won',
          (c, range, today) =>
            chasing(c, { range }, today).length - neverFromPulls(c, range, today),
        ),
        chase('Rescued', rescued),
        chase(
          'Failed',
          (c, range, today) => neverFromPulls(c, range, today) - rescued(c, range, today),
        ),
      ],
    },
    {
      lines: [
        { label: 'Biggest pull day', fact: 'pulls-biggest-day' },
        {
          label: 'Active pull days',
          run: {
            reads: PULL_TABS.map((tab) => ({ tab, columns: ['date', 'pulls'] })),
            compute: (c, r, t) => {
              const inside = inRange(r, t)
              const days = new Set<string>()
              for (const tab of PULL_TABS) {
                c[tab.tab].date.forEach((d, i) => {
                  const day = cellGameDay(d)
                  if (day && inside(d) && Number(c[tab.tab].pulls[i]) > 0) days.add(day)
                })
              }
              return formatCount(days.size)
            },
          },
        },
        { label: 'Overall luck', fact: 'pulls-vs-odds' },
        {
          label: 'Longest SSR wait (Event)',
          fact: 'pulls-longest-ssr-wait',
          values: { source: 'Event' },
        },
        {
          label: 'Longest dry run (Event)',
          fact: 'pulls-longest-dry-run',
          values: { source: 'Event' },
        },
        { label: 'Spooks', fact: 'event-spook-count', values: { rateUp: 'any rate-up' } },
        { label: 'Most frequent face', fact: 'pulls-frequent', values: { source: 'any source' } },
        { label: 'Sparks used', fact: 'pulls-sparks' },
        {
          label: 'Surprise packages (Event)',
          fact: 'pulls-surprise-packages',
          values: { source: 'Event' },
        },
      ],
    },
  ],
}
