import { EXCHANGE_TAB } from '@/config/sheets'
import { datedRows, rowsOf, type Row } from '@/services/sheets/tabReader'
import type { Columns, Fact, Filter } from '@/services/stats/facts'
import { formatDate, formatPlural } from '@/services/stats/format'
import { best, daysBetween, entry, longestGap, topWithCount } from '@/services/stats/rules'

const { tab } = EXCHANGE_TAB
export const ANY_EXCHANGE = 'any exchange'
export const MILEAGE = ['Gold Mileage', 'Silver Mileage']

const wants = (wanted: string) => (r: Row) =>
  wanted === ANY_EXCHANGE ? r.text('source') !== '' : r.text('source') === wanted
// The rows from `wanted`, in row order, dated or not. An undeclared column reads as blank.
const exchanges = (cols: Columns, wanted: string) =>
  rowsOf(cols[tab])
    .filter(wants(wanted))
    .map((r) => ({ day: r.day, nikke: r.text('nikke') }))
// The dated ones, oldest first: what the gaps run between.
const dated = (cols: Columns, wanted: string) =>
  datedRows(cols[tab])
    .filter(wants(wanted))
    .map((r) => ({ day: r.day, nikke: r.text('nikke') }))

const sourceFilter = (options: string[]): Filter => ({
  id: 'source',
  label: 'Exchanged with',
  options,
})
const reads = (...columns: string[]) => [{ tab: EXCHANGE_TAB, columns: ['source', ...columns] }]

export const EXCHANGE_FACTS: Fact[] = [
  {
    id: 'exchange-longest-liberation-wait',
    category: 'Pulls',
    title: 'Longest liberation wait',
    question: 'What was my longest wait between two liberations?',
    reads: reads('date', 'nikke'),
    compute: (c) => {
      const list = dated(c, 'Liberation')
      const waits = list
        .slice(1)
        .map((e, i) => ({ ...e, from: list[i].day, n: daysBetween(list[i].day, e.day) }))
      return best(
        waits,
        (w) => w.n,
        (w) =>
          entry(formatPlural(w.n, 'day'), `${formatDate(w.from)} to ${formatDate(w.day)}`, w.nikke),
        (w) => `${formatPlural(w.n, 'day')}, ended by ${w.nikke}`,
      )
    },
  },
  {
    id: 'exchange-most-exchanged-nikke',
    category: 'Pulls',
    title: 'Most exchanged NIKKE',
    question: 'Which NIKKE have I got the most copies of from {source}?',
    filters: [sourceFilter([ANY_EXCHANGE, ...MILEAGE, 'Union Chip', 'Bonus Recruit'])],
    reads: reads('nikke'),
    compute: (c, v) =>
      topWithCount(
        exchanges(c, v.source).map((e) => e.nikke),
        'copy',
        'copies',
      ),
  },
  {
    id: 'exchange-longest-mileage-saving',
    category: 'Pulls',
    title: 'Longest mileage saving',
    question: "What is the longest I've gone without spending {source}?",
    filters: [sourceFilter(MILEAGE)],
    reads: reads('date'),
    compute: (c, v, today) =>
      longestGap(
        dated(c, v.source).map((e) => e.day),
        today,
      ),
  },
]
