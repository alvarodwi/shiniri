import { SPENDING_TAB } from '@/config/sheets'
import { distinct } from '@/services/stats/anomalyFacts'
import type { Columns, Fact, Filter, Values } from '@/services/stats/facts'
import {
  formatCount,
  formatDate,
  formatMoney,
  formatMonth,
  formatPercent,
} from '@/services/stats/format'
import { ANY_PERIOD, dateFields, dateRange, inRange } from '@/services/stats/ranges'
import {
  addDays,
  best,
  cellGameDay,
  daysBetween,
  entry,
  longestGap,
  reply,
  sum,
} from '@/services/stats/rules'
import { SPENDING_TYPES } from '@/types/spending'
import type { SpendingType } from '@/types/spending'

const { tab } = SPENDING_TAB
const ANY_TYPE = 'any type'
const LAUNCH = '2022-11-04'
const COSTUME_TYPES: string[] = [
  'Costume',
  'Costume Gacha',
  'Event Pass',
  'Mission Pass',
] satisfies SpendingType[]
const PASS_DAYS = 30

const text = (cell: unknown) => String(cell ?? '').trim()

// Rows with any content, in row order. An undeclared column reads as blank.
function purchases(cols: Columns) {
  const t = cols[tab]
  const length = Math.max(0, ...Object.values(t).map((column) => column.length))
  return Array.from({ length }, (_, i) => ({
    date: t.date?.[i],
    day: cellGameDay(t.date?.[i]) ?? '',
    name: text(t.packageName?.[i]),
    type: text(t.type?.[i]),
    idr: Number(t.priceIdr?.[i] ?? 0),
    usd: Number(t.priceUsd?.[i] ?? 0),
    platform: text(t.platform?.[i]),
  })).filter((p) => p.type || p.idr)
}
type Purchase = ReturnType<typeof purchases>[number]

// The chosen type (all under "any type" or without the filter) inside the chosen range.
function select(cols: Columns, { type = ANY_TYPE, range }: Values, today: string) {
  const inside = range === undefined ? () => true : inRange(range, today)
  return purchases(cols).filter((p) => (type === ANY_TYPE || p.type === type) && inside(p.date))
}
const costumes = (cols: Columns, values: Values, today: string) =>
  select(cols, values, today).filter((p) => COSTUME_TYPES.includes(p.type))

// The dated purchase days, oldest first.
const days = (list: Purchase[]) => list.flatMap((p) => p.day || []).sort()

const money = (list: Purchase[], per = 1) =>
  formatMoney(sum(list, (p) => p.idr) / per, sum(list, (p) => p.usd) / per)

// A purchase as a breakdown line; the price only when the fact read it.
const line = (p: Purchase) =>
  entry(p.day && formatDate(p.day), p.name, p.type, (p.idr || p.usd) && money([p]))
// Purchases as rows, newest first.
const rows = (list: Purchase[]) =>
  [...list]
    .reverse()
    .sort((a, b) => b.day.localeCompare(a.day))
    .map(line)
const spent = (list: Purchase[], per = 1) => reply(money(list, per), rows(list))

// The group that cost the most rupiah; pass the rows in the order ties should go.
function priciestGroup(list: Purchase[], key: (p: Purchase) => string) {
  const groups = new Map<string, Purchase[]>()
  for (const p of list) {
    const k = key(p)
    if (!k) continue
    const group = groups.get(k)
    if (group) group.push(p)
    else groups.set(k, [p])
  }
  return [...groups]
}
const priciest = (groups: [string, Purchase[]][], name: (k: string) => string) =>
  best(
    groups,
    ([, list]) => sum(list, (p) => p.idr),
    ([k, list]) => `${name(k)}, ${money(list)}`,
  )

const oldestFirst = (cols: Columns) =>
  purchases(cols)
    .filter((p) => p.day)
    .sort((a, b) => a.day.localeCompare(b.day))

const typeFilter = (options: string[], anyText = ''): Filter => ({
  id: 'type',
  label: 'Purchase type',
  options,
  say: (v) => (v === ANY_TYPE ? anyText : v),
})
const anyTypeOr = (anyText?: string) => typeFilter([ANY_TYPE, ...SPENDING_TYPES], anyText)
const anyType = anyTypeOr()
const range = dateRange((cols) => cols[tab].date)

// Every fact names its purchases in the breakdown.
const reads = (...columns: string[]) => [
  { tab: SPENDING_TAB, columns: [...new Set(['packageName', ...columns])] },
]
const prices = ['priceIdr', 'priceUsd']

export const SPENDING_FACTS: Fact[] = [
  {
    id: 'spending-total',
    category: 'Spending',
    title: 'Money spent',
    question: 'How much have I spent on {type} {range}?',
    filters: [anyTypeOr('anything'), range],
    reads: reads('date', 'type', ...prices),
    compute: (c, v, today) => spent(select(c, v, today)),
  },
  {
    id: 'spending-daily',
    category: 'Spending',
    title: 'Daily cost',
    question: 'How much has this game cost me per day {range}?',
    filters: [range],
    reads: reads('date', ...prices),
    compute: (c, v, today) => {
      // Every calendar day of the period counts, from launch at the earliest to today at the latest.
      const [from, to] = dateFields(v.range, today)
      const days = daysBetween(from > LAUNCH ? from : LAUNCH, to) + 1
      if (!purchases(c).length || days < 1) return reply(null)
      return spent(select(c, v, today), days)
    },
  },
  {
    id: 'spending-count',
    category: 'Spending',
    title: 'Purchase count',
    question: 'How many {type} purchases have I made {range}?',
    filters: [anyType, range],
    reads: reads('date', 'type'),
    compute: (c, v, today) => {
      const list = select(c, v, today)
      return reply(formatCount(list.length), rows(list))
    },
  },
  {
    id: 'spending-share',
    category: 'Spending',
    title: 'Money share',
    question: 'What % of my money went to {type} {range}?',
    filters: [typeFilter([...SPENDING_TYPES]), range],
    reads: reads('date', 'type', 'priceIdr'),
    compute: (c, v, today) => {
      const list = select(c, { range: v.range ?? ANY_PERIOD }, today)
      return reply(
        formatPercent(
          sum(
            list.filter((p) => p.type === v.type),
            (p) => p.idr,
          ),
          sum(list, (p) => p.idr),
        ),
        rows(list),
      )
    },
  },
  {
    id: 'spending-priciest',
    category: 'Spending',
    title: 'Priciest purchase',
    question: 'What was my priciest {type} purchase {range}?',
    filters: [anyType, range],
    reads: reads('date', 'packageName', 'type', ...prices),
    compute: (c, v, today) => {
      return best(
        select(c, v, today),
        (p) => p.idr,
        line,
        (p) => `${p.name}, ${money([p])}`,
      )
    },
  },
  {
    id: 'spending-worst-month',
    category: 'Spending',
    title: 'Priciest month',
    question: 'Which month did I spend the most?',
    reads: reads('date', ...prices),
    compute: (c) => {
      return priciest(
        priciestGroup(oldestFirst(c), (p) => p.day.slice(0, 7)),
        formatMonth,
      )
    },
  },
  {
    id: 'spending-worst-day',
    category: 'Spending',
    title: 'Priciest day',
    question: 'Which day did I spend the most?',
    reads: reads('date', ...prices),
    compute: (c) => {
      return priciest(
        priciestGroup(oldestFirst(c), (p) => p.day),
        formatDate,
      )
    },
  },
  {
    id: 'spending-since-last',
    category: 'Spending',
    title: 'Days since buying',
    question: 'How many days since my last {type} purchase?',
    filters: [anyType],
    reads: reads('date', 'type'),
    // Purchases are dated by calendar day, which is ahead of the game day until 03:00.
    compute: (c, v, today) => {
      const last = select(c, v, today)
        .filter((p) => p.day)
        .sort((a, b) => a.day.localeCompare(b.day))
        .at(-1)
      return last
        ? reply(formatCount(Math.max(0, daysBetween(last.day, today))), [line(last)])
        : reply(null)
    },
  },
  {
    id: 'spending-dry-spell',
    category: 'Spending',
    title: 'Longest restraint',
    question: "What's the longest I've gone without buying {type}?",
    filters: [anyTypeOr('anything')],
    reads: reads('date', 'type'),
    compute: (c, v, today) => {
      const bought = days(select(c, v, today))
      const last = bought.at(-1) ?? ''
      // A purchase can be dated past the game day (see since-last), so the stretch ends no earlier.
      return longestGap(bought, last > today ? last : today)
    },
  },
  {
    id: 'spending-pass-lapse',
    category: 'Spending',
    title: 'Pass lapses',
    question: 'How many days have I gone without a monthly pass since my first one?',
    reads: reads('date', 'type'),
    compute: (c, _, today) => {
      const passes = select(c, { type: 'Monthly Pass' }, today)
      const bought = days(passes)
      if (!bought.length) return reply(null)
      let uncovered = bought[0] // the first day no pass covers yet
      let lapsed = 0
      for (const day of bought) {
        if (day > uncovered) lapsed += daysBetween(uncovered, day)
        uncovered = addDays(day > uncovered ? day : uncovered, PASS_DAYS)
      }
      if (today >= uncovered) lapsed += daysBetween(uncovered, today) + 1
      return reply(formatCount(lapsed), rows(passes))
    },
  },
  {
    id: 'spending-inflation',
    category: 'Spending',
    title: 'Dollar inflation',
    question: 'By what percent has a dollar on {platform} risen from its cheapest?',
    filters: [
      { id: 'platform', label: 'Platform', options: (c) => distinct(c[tab].platform.map(text)) },
    ],
    reads: reads('date', ...prices, 'platform'),
    compute: (c, v) => {
      const list = oldestFirst(c).filter((p) => p.platform === v.platform && p.idr && p.usd)
      const rates = list.map((p) => p.idr / p.usd)
      if (!rates.length) return reply(null)
      const cheapest = Math.min(...rates)
      return reply(
        formatPercent(rates[rates.length - 1] - cheapest, cheapest),
        list
          .map((p, i) => entry(line(p), `Rp${formatCount(Math.round(rates[i]))} a dollar`))
          .reverse(),
      )
    },
  },
  {
    id: 'spending-costume-total',
    category: 'Spending',
    title: 'Costume money',
    question: 'How much have I spent on costumes {range}?',
    filters: [range],
    reads: reads('date', 'type', ...prices),
    compute: (c, v, today) => spent(costumes(c, v, today)),
  },
  {
    id: 'spending-costume-average',
    category: 'Spending',
    title: 'Average costume price',
    question: 'What do I pay per costume purchase on average {range}?',
    filters: [range],
    reads: reads('date', 'type', ...prices),
    compute: (c, v, today) => {
      const list = costumes(c, v, today)
      return list.length ? spent(list, list.length) : reply(null)
    },
  },
  {
    id: 'spending-victim',
    category: 'Spending',
    title: 'Top NIKKE by spend',
    question: 'Which NIKKE have I spent the most on {range}?',
    filters: [range],
    reads: reads('date', 'packageName', 'type', ...prices),
    // The NIKKE is what precedes the type in packageName.
    compute: (c, v, today) => {
      return priciest(
        priciestGroup(costumes(c, v, today), (p) =>
          p.name.slice(0, Math.max(0, p.name.lastIndexOf(` ${p.type}`))),
        ),
        (name) => name,
      )
    },
  },
]
