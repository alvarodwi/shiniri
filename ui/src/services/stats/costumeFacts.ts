import { COSTUME_DATABASE_TAB } from '@/config/sheets'
import { distinct } from '@/services/stats/anomalyFacts'
import type { Columns, Fact, Filter, Values } from '@/services/stats/facts'
import {
  formatCount,
  formatDate,
  formatPercent,
  formatPlural,
  formatUsd,
} from '@/services/stats/format'
import { best, cellGameDay, entry, flagged, gapsBetween, reply, sum } from '@/services/stats/rules'
import { gameDay } from '@/utils/gameDay'

const { tab } = COSTUME_DATABASE_TAB
const ANY_GRADE = 'any grade'
const ANY_SOURCE = 'any source'
const PASS_SOURCES = ['Event Pass', 'Mission Pass']

const text = (cell: unknown) => String(cell ?? '').trim()

// Rows with any content. An undeclared column reads as blank.
function costumes(cols: Columns) {
  const t = cols[tab]
  const length = Math.max(0, ...Object.values(t).map((column) => column.length))
  return Array.from({ length }, (_, i) => ({
    nikke: text(t.nikke?.[i]),
    name: text(t.costumeName?.[i]),
    date: cellGameDay(t.releaseDate?.[i]),
    usd: Number(text(t.priceUsd?.[i])) || 0, // Free, blank and text add 0
    grade: text(t.grade?.[i]),
    source: text(t.source?.[i]),
    owned: flagged(t.owned?.[i]),
    blank: !Object.values(t).some((column) => text(column[i])),
  })).filter((c) => !c.blank)
}

type Costume = ReturnType<typeof costumes>[number]
// A costume as a breakdown line; `owned` adds whether it is.
const line = (c: Costume, owned = false) =>
  entry(c.nikke, c.name, c.date && formatDate(c.date), owned && (c.owned ? 'owned' : 'missing'))
// Newest release first, undated last.
const newest = (set: Costume[]) =>
  [...set].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
const lines = (set: Costume[], owned = false) => newest(set).map((c) => line(c, owned))
const priced = (set: Costume[]) =>
  newest(set.filter((c) => c.usd)).map((c) => entry(line(c), formatUsd(c.usd)))

// The costumes of the chosen grade and source; a blank cell matches only the "any" option.
const select = (cols: Columns, { grade = ANY_GRADE, source = ANY_SOURCE }: Values) =>
  costumes(cols).filter(
    (c) =>
      (grade === ANY_GRADE || c.grade === grade) && (source === ANY_SOURCE || c.source === source),
  )

// A set with no costumes is no answer; owning none of an existing one is "0".
const countOf = (set: Costume[], wantOwned: boolean) => {
  const counted = set.filter((c) => c.owned === wantOwned)
  return set.length ? reply(formatCount(counted.length), lines(counted)) : reply(null)
}

// Costumes already out; a future or blank date is not released.
const released = (cols: Columns, today: string) =>
  costumes(cols).filter((c) => c.date && c.date <= today)

const grade: Filter = {
  id: 'grade',
  label: 'Grade',
  options: (c) => [ANY_GRADE, ...distinct(c[tab].grade.map(text))],
  say: (v) => (v === ANY_GRADE ? '' : v),
}
const source: Filter = {
  id: 'source',
  label: 'Costume source',
  options: (c) => [ANY_SOURCE, ...distinct(c[tab].source.map(text))],
}

// "What % of costumes", not "of any source costumes".
const sourceBeforeNoun: Filter = { ...source, say: (v) => (v === ANY_SOURCE ? '' : v) }

// Every fact names its costumes in the breakdown.
const reads = (...columns: string[]) => [
  { tab: COSTUME_DATABASE_TAB, columns: [...new Set(['nikke', 'costumeName', ...columns])] },
]

export const COSTUME_FACTS: Fact[] = [
  {
    id: 'costume-owned',
    category: 'Database',
    title: 'Costumes owned',
    question: 'How many {grade} costumes from {source} do I own?',
    filters: [grade, source],
    reads: reads('grade', 'source', 'owned'),
    compute: (c, v) => countOf(select(c, v), true),
  },
  {
    id: 'costume-completion',
    category: 'Database',
    title: 'Wardrobe completion',
    question: 'What % of {source} costumes do I own?',
    filters: [sourceBeforeNoun],
    reads: reads('source', 'owned'),
    compute: (c, v) => {
      const set = select(c, v)
      return reply(formatPercent(set.filter((x) => x.owned).length, set.length), lines(set, true))
    },
  },
  {
    id: 'costume-missing',
    category: 'Database',
    title: 'Missing costumes',
    question: 'How many {grade} costumes from {source} am I missing?',
    filters: [grade, source],
    reads: reads('grade', 'source', 'owned'),
    compute: (c, v) => countOf(select(c, v), false),
  },
  {
    id: 'costume-dressed',
    category: 'Database',
    title: 'Dressed NIKKE',
    question: 'How many NIKKE have a costume I own?',
    reads: reads('nikke', 'owned'),
    compute: (c) => {
      const set = costumes(c)
      const dressed = new Set(set.flatMap((x) => (x.owned && x.nikke ? [x.nikke] : [])))
      return set.length ? reply(formatCount(dressed.size), [...dressed]) : reply(null)
    },
  },
  {
    id: 'costume-skipped-passes',
    category: 'Database',
    title: 'Skipped passes',
    question: 'How many pass costumes have I let go?',
    reads: reads('source', 'owned'),
    compute: (c) =>
      countOf(
        costumes(c).filter((x) => PASS_SOURCES.includes(x.source)),
        false,
      ),
  },
  {
    id: 'costume-oldest-gap',
    category: 'Database',
    title: 'Oldest wardrobe gap',
    question: 'Which released costume have I gone longest without?',
    reads: reads('nikke', 'costumeName', 'owned', 'releaseDate'),
    compute: (c, _v, today) => {
      return best(
        released(c, today).filter((x) => !x.owned),
        (x) => -Date.parse(x.date!),
        (x) => `${x.nikke}, ${x.name}, ${formatDate(x.date!)}`,
      )
    },
  },
  {
    id: 'costume-by-year',
    category: 'Database',
    title: 'Wardrobe by year',
    question: 'How many of the {grade} costumes from {source} released in {year} do I own?',
    filters: [
      {
        id: 'year',
        label: 'Year',
        // Options take no `today`, so the clock decides which years are out.
        options: (cols) => {
          const today = gameDay()
          return distinct(
            cols[tab].releaseDate?.flatMap((d) => {
              const day = cellGameDay(d)
              return day && day <= today ? day.slice(0, 4) : []
            }) ?? [],
          ).sort()
        },
      },
      grade,
      source,
    ],
    reads: reads('grade', 'source', 'owned', 'releaseDate'),
    compute: (c, v, today) => {
      const inYear = select(c, v).filter(
        (x) => x.date && x.date <= today && x.date.startsWith(v.year),
      )
      return inYear.length
        ? reply(
            `${formatCount(inYear.filter((x) => x.owned).length)} of ${formatCount(inYear.length)}`,
            lines(inYear, true),
          )
        : reply(null)
    },
  },
  {
    id: 'costume-drought',
    category: 'Database',
    title: 'Release drought',
    question: 'What was the longest gap between two costume releases?',
    reads: reads('releaseDate'),
    compute: (c, _v, today) => {
      const days = [...new Set(released(c, today).map((x) => x.date!))].sort()
      if (days.length < 2) return reply(null)
      return best(
        gapsBetween(days, days[days.length - 1]).slice(0, -1), // the last runs to itself
        (g) => g.n,
        (g) => `${formatPlural(g.n, 'day')}, ${formatDate(g.from)} to ${formatDate(g.to)}`,
      )
    },
  },
  {
    id: 'costume-upcoming',
    category: 'Database',
    title: 'Upcoming costumes',
    question: 'How many costumes are still to be released?',
    reads: reads('releaseDate'),
    compute: (c, _v, today) => {
      const all = costumes(c)
      const coming = all
        .filter((x) => x.date && x.date > today)
        .sort((a, b) => b.date!.localeCompare(a.date!))
      return all.length
        ? reply(
            formatCount(coming.length),
            coming.map((x) => line(x)),
          )
        : reply(null)
    },
  },
  {
    id: 'costume-list-value',
    category: 'Database',
    title: 'List value of the wardrobe',
    question: 'What is the list price of my {source} costumes?',
    filters: [sourceBeforeNoun],
    reads: reads('source', 'owned', 'priceUsd'),
    compute: (c, v) => {
      const set = select(c, v)
      const owned = set.filter((x) => x.owned)
      return set.length ? reply(formatUsd(sum(owned, (x) => x.usd)), priced(owned)) : reply(null)
    },
  },
  {
    id: 'costume-skipped-value',
    category: 'Database',
    title: 'Value I skipped',
    question: 'What is the list price of the pass costumes I let go?',
    reads: reads('source', 'owned', 'priceUsd'),
    compute: (c) => {
      const passes = costumes(c).filter((x) => PASS_SOURCES.includes(x.source))
      const skipped = passes.filter((x) => !x.owned)
      return passes.length
        ? reply(formatUsd(sum(skipped, (x) => x.usd)), priced(skipped))
        : reply(null)
    },
  },
]
