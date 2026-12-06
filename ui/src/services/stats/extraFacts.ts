import { EXTRA_TAB } from '@/config/sheets'
import type { Columns, Fact, Values } from '@/services/stats/facts'
import { formatCount, formatPlural } from '@/services/stats/format'
import { ANY_PERIOD, dateRange, inRange } from '@/services/stats/ranges'
import { cellDate, entry, reply, sum } from '@/services/stats/rules'
import { FREE_PULLS, GUARANTEED } from '@/types/other'
import type { OtherType } from '@/types/other'

const { tab } = EXTRA_TAB
const FREEBIES: OtherType[] = ['Welfare Unit', 'Welfare Pass']

// The indexes of the rows from one of `sources`.
const rowsFrom = (cols: Columns, ...sources: OtherType[]) =>
  cols[tab].source.flatMap((cell, i) =>
    (sources as string[]).includes(String(cell).trim()) ? [i] : [],
  )
// SSRs from those sources inside the chosen range.
const ssrsIn = (
  cols: Columns,
  { range = ANY_PERIOD }: Values,
  today: string,
  ...sources: OtherType[]
) => {
  const within = inRange(range, today)
  const t = cols[tab]
  const rows = rowsFrom(cols, ...sources).filter((i) => within(t.date[i]))
  const n = (i: number) => Number(t.totalSsr[i])
  const lines = rows
    .filter((i) => n(i) > 0)
    .map((i) => entry(cellDate(t.date[i]), t.source[i], formatPlural(n(i), 'SSR')))
  return reply(formatCount(sum(rows, n)), lines.reverse())
}

const range = dateRange((cols) => cols[tab].date)
const reads = (...columns: string[]) => [{ tab: EXTRA_TAB, columns: ['source', ...columns] }]

export const EXTRA_FACTS: Fact[] = [
  {
    id: 'extra-free-hits',
    category: 'Pulls',
    title: 'Free pull hits',
    question: 'How many SSRs have free pulls given me {range}?',
    filters: [range],
    reads: reads('date', 'totalSsr'),
    compute: (c, v, today) => ssrsIn(c, v, today, FREE_PULLS),
  },
  {
    id: 'extra-free-rate-ups',
    category: 'Pulls',
    title: 'Free rate-ups',
    question: 'How many times has a free pull given me the rate-up?',
    reads: reads('date', 'rateUpName', 'ssrDetails'),
    compute: (c) => {
      const t = c[tab]
      const hits = rowsFrom(c, FREE_PULLS).filter((i) => {
        const name = String(t.rateUpName[i] ?? '').trim()
        return name !== '' && String(t.ssrDetails[i] ?? '').trim() === name
      })
      return reply(
        formatCount(hits.length),
        hits.map((i) => entry(cellDate(t.date[i]), t.rateUpName[i])).reverse(),
      )
    },
  },
  {
    id: 'extra-freebie-haul',
    category: 'Pulls',
    title: 'Freebie haul',
    question: 'How many free copies have I been handed {range}?',
    filters: [range],
    reads: reads('date', 'totalSsr'),
    compute: (c, v, today) => ssrsIn(c, v, today, ...FREEBIES),
  },
  {
    id: 'extra-bonus-guests',
    category: 'Pulls',
    title: 'Bonus guests',
    question: 'How many SSRs beyond the guarantee have guaranteed recruits given me?',
    reads: reads('date', 'totalSsr', 'ssrDetails'),
    // A row is one recruit with one guarantee.
    compute: (c) => {
      const t = c[tab]
      const extra = (i: number) => Math.max(Number(t.totalSsr[i]) - 1, 0)
      const rows = rowsFrom(c, GUARANTEED)
      const lines = rows
        .filter((i) => extra(i) > 0)
        .map((i) =>
          entry(cellDate(t.date[i]), formatPlural(extra(i), 'extra SSR'), t.ssrDetails[i]),
        )
      return reply(formatCount(sum(rows, extra)), lines.reverse())
    },
  },
]
