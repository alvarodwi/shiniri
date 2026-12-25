import { NIKKE_DATABASE_TAB, SOCIAL_TAB } from '@/config/sheets'
import type { Columns, Fact } from '@/services/stats/facts'
import { formatCount, formatDate, formatPlural, formatShareOf } from '@/services/stats/format'
import { ANY_PERIOD, dateRange, inRange } from '@/services/stats/ranges'
import { best, cellDate, entry, flagged, groupByGameDay, reply } from '@/services/stats/rules'
import type { ReadCell } from '@/types/sheet'

const { tab } = SOCIAL_TAB
const total = (cells: ReadCell[], rows: number[]) =>
  rows.reduce((sum, i) => sum + Number(cells[i]), 0)

// The indexes of the rows inside the chosen range.
const rowsIn = (cols: Columns, range: string | undefined, today: string) => {
  const within = inRange(range ?? ANY_PERIOD, today)
  return cols[tab].date.flatMap((date, i) => (within(date) ? [i] : []))
}

// Each row in range with its pulls and SSRs, newest first; `only` drops rows that add nothing.
const lines = (cols: Columns, rows: number[], only?: 'pulls' | 'totalSsr') => {
  const t = cols[tab]
  return rows
    .filter((i) => !only || Number(t[only][i]) > 0)
    .map((i) =>
      entry(
        cellDate(t.date[i]),
        only !== 'totalSsr' && formatPlural(Number(t.pulls[i]), 'pull'),
        only !== 'pulls' && formatPlural(Number(t.totalSsr[i]), 'SSR'),
        only === 'totalSsr' && t.ssrDetails[i],
      ),
    )
    .reverse()
}

const range = dateRange((cols) => cols[tab].date)
const reads = (...columns: string[]) => [{ tab: SOCIAL_TAB, columns: ['date', ...columns] }]

export const SOCIAL_FACTS: Fact[] = [
  {
    id: 'social-pulls',
    category: 'Pulls',
    title: 'Social pulls',
    question: 'How many social pulls did I make {range}?',
    filters: [range],
    reads: reads('pulls'),
    compute: (c, v, today) => {
      const rows = rowsIn(c, v.range, today)
      return reply(formatCount(total(c[tab].pulls, rows)), lines(c, rows, 'pulls'))
    },
  },
  {
    id: 'social-ssr',
    category: 'Pulls',
    title: 'Social SSRs',
    question: 'How many SSRs did social pulls give me {range}?',
    filters: [range],
    reads: reads('totalSsr', 'ssrDetails'),
    compute: (c, v, today) => {
      const rows = rowsIn(c, v.range, today)
      return reply(formatCount(total(c[tab].totalSsr, rows)), lines(c, rows, 'totalSsr'))
    },
  },
  {
    id: 'social-luck',
    category: 'Pulls',
    title: 'Social luck',
    question: 'What % of my social pulls {range} gave an SSR, against an expected 2?',
    filters: [range],
    reads: reads('pulls', 'totalSsr'),
    compute: (c, v, today) => {
      const rows = rowsIn(c, v.range, today)
      const pulls = total(c[tab].pulls, rows)
      const ssr = total(c[tab].totalSsr, rows)
      const share = formatShareOf(ssr, pulls)
      return reply(share, share === null ? [] : lines(c, rows))
    },
  },
  {
    id: 'social-biggest-day',
    category: 'Pulls',
    title: 'Biggest social day',
    question: "What is the most social pulls I've made in one day {range}?",
    filters: [range],
    reads: reads('pulls'),
    compute: (c, v, today) => {
      const within = inRange(v.range ?? ANY_PERIOD, today)
      const days = groupByGameDay(c[tab].date)
        .filter(([day]) => within(day))
        .map(([day, rows]) => ({ day, pulls: total(c[tab].pulls, rows) }))
      return best(
        days,
        (d) => d.pulls,
        (d) => `${formatCount(d.pulls)} (${formatDate(d.day)})`,
      )
    },
  },
  {
    id: 'social-missing',
    category: 'Pulls',
    title: 'Still missing',
    question: 'How many NIKKE in the social pool have I never pulled from it?',
    reads: [
      { tab: SOCIAL_TAB, columns: ['ssrDetails'] },
      { tab: NIKKE_DATABASE_TAB, columns: ['nikke', 'rarity', 'limited', 'overspec'] },
    ],
    compute: (c) => {
      const db = c[NIKKE_DATABASE_TAB.tab]
      const pool = db.nikke.filter(
        (name, i) =>
          name && db.rarity[i] === 'SSR' && !flagged(db.limited[i]) && !flagged(db.overspec[i]),
      )
      const pulled = new Set(
        c[tab].ssrDetails.flatMap((cell) =>
          String(cell)
            .split(',')
            .map((name) => name.trim()),
        ),
      )
      if (!pool.length) return reply(null)
      const missing = pool.filter((n) => !pulled.has(String(n))).map(String)
      return reply(formatCount(missing.length), missing)
    },
  },
]
