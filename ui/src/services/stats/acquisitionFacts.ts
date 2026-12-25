import { ACQUISITION_LOG_TAB, NIKKE_DATABASE_TAB } from '@/config/sheets'
import { text } from '@/services/sheets/tabReader'
import { distinct } from '@/services/stats/anomalyFacts'
import type { Columns, Fact, Filter, Values } from '@/services/stats/facts'
import { formatCount, formatDate, formatPlural } from '@/services/stats/format'
import { ATTRIBUTES, anyTraitFilter, withTrait } from '@/services/stats/pullFacts'
import { ANY_PERIOD, dateRange, inRange } from '@/services/stats/ranges'
import {
  best,
  cellGameDay,
  count,
  daysBetween,
  entry,
  reply,
  topWithCount,
} from '@/services/stats/rules'
import type { ReadCell } from '@/types/sheet'

// Facts on the computed AcquisitionLog tab: one row per NIKKE, one slot per copy.

const TAB = ACQUISITION_LOG_TAB.tab
// Slot header to the stage's name on the cards.
const STAGES: Record<string, string> = {
  firstCopy: 'first copy',
  ...Object.fromEntries([1, 2, 3].map((n) => [`lb${n}`, `LB${n}`])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`c${n}`, `core ${n}`])),
}
const SLOTS = Object.keys(STAGES)

type Copy = { day: string; source: string }
// A filled slot is date, newline, source. '?' (untracked), blank and row 2's slot number are null.
function copy(cell: ReadCell): Copy | null {
  const [, day, source] = text(cell).match(/^(\d{4}-\d{2}-\d{2})\n(.+)$/) ?? []
  return day ? { day, source: source.trim() } : null
}

// One entry per NIKKE row, in row order. An undeclared column reads as blank.
function roster(cols: Columns) {
  const t = cols[TAB]
  return t.nikke.flatMap((cell, i) => {
    const nikke = text(cell)
    return nikke
      ? [
          {
            nikke,
            confidence: text(t.confidence?.[i]),
            release: cellGameDay(t.releaseDate?.[i]),
            at: (slot: string) => copy(t[slot]?.[i]),
          },
        ]
      : []
  })
}

// The known copies of one slot column, row 2 and unknowns left out.
const column = (cols: Columns, slot: string) => cols[TAB][slot].flatMap((c) => copy(c) ?? [])

const daysLine = (x: { nikke: string; n: number }) => `${x.nikke}, ${formatPlural(x.n, 'day')}`
const longestDays = (list: { nikke: string; n: number }[]) => best(list, (x) => x.n, daysLine)
// One copy as a breakdown line.
const copyLine = (nikke: string, slot: string, got: Copy) =>
  entry(formatDate(got.day), nikke, STAGES[slot], got.source)
// [day, line] pairs as rows, newest first.
const newest = (list: { day: string; line: string }[]) =>
  [...list]
    .reverse()
    .sort((a, b) => b.day.localeCompare(a.day))
    .map((x) => x.line)

// Days from first copy to core 7, for the NIKKE where both are known.
const maxWaits = (cols: Columns) =>
  roster(cols).flatMap((r) => {
    const from = r.at('firstCopy')
    const to = r.at('c7')
    return from && to ? [{ nikke: r.nikke, n: daysBetween(from.day, to.day) }] : []
  })

const nikkeFilter: Filter = {
  id: 'nikke',
  label: 'NIKKE',
  options: (c) => distinct(c[TAB].nikke.map(text)),
}
const stage: Filter = { id: 'stage', label: 'Stage', options: Object.values(STAGES) }
const source: Filter = {
  id: 'source',
  label: 'Source',
  options: (c) => distinct(column(c, 'firstCopy').map((x) => x.source)),
}
const confidence: Filter = {
  id: 'confidence',
  label: 'Confidence',
  options: ['Perfect', 'Good', 'Approx', 'Unknown'],
}
const trait = anyTraitFilter((c) => distinct(c[TAB].nikke.map(text)))

const reads = (...columns: string[]) => [{ tab: ACQUISITION_LOG_TAB, columns }]
const traitReads = (...columns: string[]) => [
  ...reads('nikke', 'c7', ...columns),
  { tab: NIKKE_DATABASE_TAB, columns: ['nikke', ...ATTRIBUTES] },
]

// The earliest core 7 among the NIKKE with the chosen trait.
function firstMaxCore(cols: Columns, values: Values, recordedOnly: boolean) {
  const wanted = withTrait(cols, values.trait)
  const list = roster(cols).flatMap((r) => {
    const max = r.at('c7')
    return max && wanted(r.nikke) && (!recordedOnly || r.confidence === 'Perfect')
      ? [{ nikke: r.nikke, day: max.day }]
      : []
  })
  return best(
    list,
    (x) => -Date.parse(x.day),
    (x) => `${x.nikke}, ${formatDate(x.day)}`,
  )
}

export const ACQUISITION_FACTS: Fact[] = [
  {
    id: 'acquisition-copy-date',
    category: 'Roster',
    title: 'Copy date',
    question: 'When did {nikke} reach {stage}, and from which source?',
    filters: [nikkeFilter, stage],
    reads: reads('nikke', ...SLOTS),
    compute: (c, v) => {
      const slot = SLOTS.find((s) => STAGES[s] === v.stage)!
      const got = roster(c)
        .find((r) => r.nikke === v.nikke)
        ?.at(slot)
      return got
        ? reply(`${formatDate(got.day)}, ${got.source}`, [copyLine(v.nikke, slot, got)])
        : reply(null)
    },
  },
  {
    id: 'acquisition-lb-wait',
    category: 'Roster',
    title: 'Limit break wait',
    question: 'How many days did {nikke} take from first copy to LB3?',
    filters: [nikkeFilter],
    reads: reads('nikke', 'firstCopy', 'lb3'),
    compute: (c, v) => {
      const row = roster(c).find((r) => r.nikke === v.nikke)
      const from = row?.at('firstCopy')
      const to = row?.at('lb3')
      return from && to
        ? reply(formatPlural(daysBetween(from.day, to.day), 'day'), [
            copyLine(v.nikke, 'lb3', to),
            copyLine(v.nikke, 'firstCopy', from),
          ])
        : reply(null)
    },
  },
  {
    id: 'acquisition-fastest-max',
    category: 'Roster',
    title: 'Fastest max core',
    question: 'Which NIKKE went from first copy to core 7 fastest?',
    reads: reads('nikke', 'firstCopy', 'c7'),
    compute: (c) => best(maxWaits(c), (x) => -x.n, daysLine),
  },
  {
    id: 'acquisition-slowest-max',
    category: 'Roster',
    title: 'Slowest max core',
    question: 'Which NIKKE took longest from first copy to core 7?',
    reads: reads('nikke', 'firstCopy', 'c7'),
    compute: (c) => longestDays(maxWaits(c)),
  },
  {
    id: 'acquisition-drought',
    category: 'Roster',
    title: 'Dupe drought',
    question: "What's the longest wait between two copies of one NIKKE?",
    reads: reads('nikke', ...SLOTS),
    compute: (c) => {
      const gaps = roster(c).flatMap((r) =>
        SLOTS.slice(1).flatMap((slot, i) => {
          const from = r.at(SLOTS[i])
          const to = r.at(slot)
          return from && to
            ? [{ nikke: r.nikke, from: from.day, n: daysBetween(from.day, to.day) }]
            : []
        }),
      )
      return best(
        gaps,
        (g) => g.n,
        (g) => `${g.nikke}, ${formatPlural(g.n, 'day')} from ${formatDate(g.from)}`,
      )
    },
  },
  {
    id: 'acquisition-first-meetings',
    category: 'Roster',
    title: 'First meetings',
    question: 'How many NIKKE did I first get from {source} {range}?',
    filters: [source, dateRange((c) => column(c, 'firstCopy').map((x) => x.day))],
    reads: reads('nikke', 'firstCopy'),
    compute: (c, v, today) => {
      const inside = inRange(v.range ?? ANY_PERIOD, today)
      const met = roster(c).flatMap((r) => {
        const got = r.at('firstCopy')
        return got && got.source === v.source && inside(got.day)
          ? [{ day: got.day, line: copyLine(r.nikke, 'firstCopy', got) }]
          : []
      })
      return count(met.length, newest(met))
    },
  },
  {
    id: 'acquisition-finishing-source',
    category: 'Roster',
    title: 'Finishing source',
    question: 'Which source most often gave the core 7 copy?',
    reads: reads('c7'),
    compute: (c) =>
      topWithCount(
        column(c, 'c7').map((x) => x.source),
        'NIKKE',
        'NIKKE',
      ),
  },
  {
    id: 'acquisition-release-day',
    category: 'Roster',
    title: 'Release day pickups',
    question: 'How many NIKKE did I get on their release day {range}?',
    filters: [dateRange((c) => column(c, 'firstCopy').map((x) => x.day))],
    // Both columns are cut from the same rows, so they line up by index.
    reads: reads('nikke', 'releaseDate', 'firstCopy'),
    compute: (c, v, today) => {
      const inside = inRange(v.range ?? ANY_PERIOD, today)
      const same = roster(c).flatMap((r) => {
        const got = r.at('firstCopy')
        return got && got.day === r.release && inside(got.day)
          ? [{ day: got.day, line: copyLine(r.nikke, 'firstCopy', got) }]
          : []
      })
      return count(same.length, newest(same))
    },
  },
  {
    id: 'acquisition-late-arrival',
    category: 'Roster',
    title: 'Late arrival',
    question: 'Which NIKKE took longest after release to reach me?',
    reads: reads('nikke', 'releaseDate', ...SLOTS),
    compute: (c) => {
      const list = roster(c)
      // Logging starts at the earliest copy on the tab; older releases may have arrived unlogged.
      const start = SLOTS.flatMap((s) => column(c, s).map((x) => x.day)).sort((a, b) =>
        a.localeCompare(b),
      )[0]
      return longestDays(
        list.flatMap((r) => {
          const first = r.at('firstCopy')
          return first && r.release && r.release >= start
            ? [{ nikke: r.nikke, n: daysBetween(r.release, first.day) }]
            : []
        }),
      )
    },
  },
  {
    id: 'acquisition-confidence',
    category: 'Roster',
    title: 'History confidence',
    question: 'How many NIKKE have {confidence} history?',
    filters: [confidence],
    reads: reads('nikke', 'confidence'),
    compute: (c, v) => {
      const all = roster(c).filter((r) => r.confidence)
      const names = all.filter((r) => r.confidence === v.confidence).map((r) => r.nikke)
      return all.length ? reply(formatCount(names.length), names) : reply(null)
    },
  },
  {
    id: 'acquisition-first-max',
    category: 'Roster',
    title: 'First max core',
    question: 'Which {trait} NIKKE reached core 7 first?',
    filters: [trait],
    reads: traitReads(),
    compute: (c, v) => firstMaxCore(c, v, false),
  },
  {
    id: 'acquisition-first-recorded-max',
    category: 'Roster',
    title: 'First recorded core',
    question: 'Which fully recorded {trait} NIKKE reached core 7 first?',
    filters: [trait],
    reads: traitReads('confidence'),
    compute: (c, v) => firstMaxCore(c, v, true),
  },
]
