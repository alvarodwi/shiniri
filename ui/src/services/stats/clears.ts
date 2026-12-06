import type { Columns, Filter } from '@/services/stats/facts'
import {
  formatCount,
  formatDate,
  formatDuration,
  formatPercent,
  formatPlural,
  formatSigned,
} from '@/services/stats/format'
import { dateRange, inRange } from '@/services/stats/ranges'
import { best, cellGameDay, cellTime, entry, groupByGameDay, reply } from '@/services/stats/rules'

// What the Campaign and Tower tabs share: one row per stage or floor clear.

export const SLOT_NAMES = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5']

// Columns a fact did not declare read as blank.
export function clears(cols: Columns, tab: 'Campaign' | 'Tower') {
  const t = cols[tab]
  const length = Math.max(...Object.values(t).map((c) => c.length))
  const text = (name: string, i: number) => String(t[name]?.[i] ?? '')
  return Array.from({ length }, (_, i) => {
    const mode = text('mode', i)
    const stage = text('stageName', i)
    const floor = Number(t.floor?.[i])
    return {
      date: t.date?.[i],
      at: cellTime(t.date?.[i]),
      day: cellGameDay(t.date?.[i]) ?? '',
      mode,
      stage,
      floor,
      chapter: Number(t.chapter?.[i]),
      // "Tetra 1045F", "Hard 46-40 BOSS"
      name:
        tab === 'Tower'
          ? `${mode} ${floor}F`
          : `${mode} ${stage.replace(/ HARD\b/, '').replace(/ STAGE$/, '')}`,
      boss: tab === 'Tower' ? floor % 10 === 0 : stage.endsWith('BOSS'),
      team: SLOT_NAMES.map((s) => text(s, i)).filter(Boolean),
      rec: Number(t.recommendedCp?.[i]),
      cp: Number(t.teamCp?.[i]),
      synchro: text('synchroLevel', i),
    }
  }).sort((a, b) => (a.at || Infinity) - (b.at || Infinity) || 0) // undated rows keep sheet order, last
}
export type Clear = ReturnType<typeof clears>[number]

// Campaign stages only; SUB and EX are side stages.
export const kind = (c: Clear) =>
  /^sub\b/i.test(c.stage) ? 'SUB' : /^ex\b/i.test(c.stage) ? 'EX' : 'story'
export const story = (list: Clear[]) => list.filter((c) => kind(c) === 'story')
export const chapterNumbers = (list: Clear[]) =>
  [...new Set(list.map((c) => c.chapter))].sort((a, b) => a - b).map(String)

export const within = (list: Clear[], range: string, today: string) => {
  const match = inRange(range, today)
  return list.filter((c) => match(c.date))
}
export const timed = (list: Clear[]) => list.filter((c) => !Number.isNaN(c.at))

// A clear as a breakdown line, its date first when it has one; clears as rows, newest first.
export const clearLine = (c: Clear, ...more: unknown[]) =>
  entry(c.day && formatDate(c.day), c.name, ...more)
export const clearRows = (list: Clear[], more: (c: Clear) => unknown = () => '') =>
  list.map((c) => clearLine(c, more(c))).reverse()

export const nikkesIn = (list: Clear[]) => [...new Set(list.flatMap((c) => c.team))]
export const nikkeFilter = (options: (cols: Columns) => Clear[]): Filter => ({
  id: 'nikke',
  label: 'NIKKE',
  options: (cols) => nikkesIn(options(cols)).sort((a, b) => a.localeCompare(b)),
})
export const clearRange = (...tabs: string[]) =>
  dateRange((cols) => tabs.flatMap((tab) => cols[tab].date))

// The most frequent key with its count; a tie goes to the one seen first.
const counted = (keys: string[], unit: string, plural?: string) => {
  const counts = new Map<string, number>()
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1)
  return best(
    [...counts],
    ([, n]) => n,
    ([k, n]) => `${k}, ${formatPlural(n, unit, plural)}`,
    ([k, n]) => `${k} (${formatPlural(n, unit, plural)})`,
  )
}

export const favouriteNikke = (list: Clear[], unit: string, plural?: string) =>
  counted(
    list.flatMap((c) => c.team),
    unit,
    plural,
  )
const teamKey = (c: Clear) => [...c.team].sort((a, b) => a.localeCompare(b)).join(', ')
export const favouriteTeam = (list: Clear[], unit: string) =>
  counted(list.filter((c) => c.team.length === 5).map(teamKey), unit)
export const favouriteDuo = (list: Clear[], unit: string) =>
  counted(
    list.flatMap((c) => {
      const team = [...c.team].sort((a, b) => a.localeCompare(b))
      return team.flatMap((a, i) => team.slice(i + 1).map((b) => `${a} and ${b}`))
    }),
    unit,
  )

export const countClears = (list: Clear[], more?: (c: Clear) => unknown) =>
  reply(formatCount(list.length), clearRows(list, more))
export const nikkeClears = (list: Clear[], nikke: string) =>
  countClears(list.filter((c) => c.team.includes(nikke)))
export const differentNikkes = (list: Clear[]) => {
  const names = nikkesIn(list)
  return reply(formatCount(names.length), names)
}
export function outing(list: Clear[], nikke: string, which: 'first' | 'last') {
  const used = list.filter((c) => c.day && c.team.includes(nikke))
  const clear = used.at(which === 'first' ? 0 : -1)
  return clear ? reply(`${formatDate(clear.day)} (${clear.name})`, [clearLine(clear)]) : reply(null)
}

// The longest run of clears in time order where `joins` links each one to the one before.
function longestRun(list: Clear[], joins: (a: Clear, b: Clear) => boolean) {
  const runs: Clear[][] = []
  for (const c of timed(list)) {
    const run = runs.at(-1)
    if (run && joins(run[run.length - 1], c)) run.push(c)
    else runs.push([c])
  }
  return runs
}
// The longest run as the answer, every run as a row; no run at all is 0.
const longest = (runs: Clear[][], say: (run: Clear[]) => string) =>
  runs.length ? best(runs, (r) => r.length, say) : reply('0')

export const loyalTeam = (list: Clear[], unit: string) =>
  longest(
    longestRun(list, (a, b) => teamKey(a) === teamKey(b)),
    (r) => `${formatPlural(r.length, unit)} (from ${r[0].name})`,
  )

export const longestSitting = (list: Clear[], unit: string) =>
  longest(
    longestRun(list, (a, b) => b.at - a.at <= 30 * 60_000),
    (r) => {
      const duration = formatDuration(r[r.length - 1].at - r[0].at)
      return `${formatPlural(r.length, unit)} in ${duration} (${formatDate(r[0].day)})`
    },
  )

export function benchedLongest(list: Clear[]) {
  const last = new Map<string, Clear>()
  for (const c of timed(list)) for (const n of c.team) last.set(n, c)
  return best(
    [...last],
    ([, c]) => -c.at,
    ([n, c]) => `${n} (last used ${formatDate(c.day)})`,
  )
}

// Each NIKKE's first clear, in time order.
export function debuts(list: Clear[]) {
  const first = new Map<string, Clear>()
  for (const c of timed(list)) for (const n of c.team) if (!first.has(n)) first.set(n, c)
  return first
}
// Debuts come from the whole history; the range only picks which ones count.
export function newestRecruit(list: Clear[], range: string, today: string) {
  const match = inRange(range, today)
  return best(
    [...debuts(list)].filter(([, c]) => match(c.date)),
    ([, c]) => c.at,
    ([n, c]) => `${n} (debut ${formatDate(c.day)}, ${c.name})`,
  )
}

// The gap is teamCp - recommendedCp; a row without a recommended CP has none.
const rated = (list: Clear[]) => list.filter((c) => c.rec > 0 && c.cp > 0)
export const underdogs = (list: Clear[]) => rated(list).filter((c) => c.cp < c.rec)
const percentOf = (c: Clear) => Math.round(((c.cp - c.rec) / c.rec) * 100)

export const biggestUnderdog = (list: Clear[]) =>
  best(
    underdogs(list),
    (c) => c.rec - c.cp,
    (c) => `${formatCount(c.rec - c.cp)} CP under, ${percentOf(c)}% (${c.name})`,
  )
export const biggestOverkill = (list: Clear[]) =>
  best(
    rated(list).filter((c) => c.cp > c.rec),
    (c) => c.cp - c.rec,
    (c) => `${formatCount(c.cp - c.rec)} CP over, ${formatSigned(percentOf(c))}% (${c.name})`,
  )
const cpLine = (c: Clear) => `${formatCount(c.cp)} CP of ${formatCount(c.rec)}`
export function underdogShare(list: Clear[]) {
  const share = formatPercent(underdogs(list).length, rated(list).length)
  return reply(share, share === null ? [] : clearRows(rated(list), cpLine))
}
export const underdogCount = (list: Clear[]) => countClears(underdogs(list), cpLine)

// synchroLevel is one level, or lists one per slot.
export const passengers = (list: Clear[]) =>
  countClears(
    list.filter((c) => c.synchro.split(',').some((l) => Number(l) === 1)),
    (c) => `synchro ${c.synchro}`,
  )

// The clears of each game day, oldest day first.
export const clearDays = (list: Clear[]) =>
  groupByGameDay(list.map((c) => c.date)).map(([day, rows]) => ({
    day,
    list: rows.map((i) => list[i]),
  }))
export type ClearDay = ReturnType<typeof clearDays>[number]
// The game day with the most clears, named by `say`; every day as a row. No day at all is 0.
export function busiest(list: Clear[], say: (d: ClearDay) => string) {
  const days = clearDays(list)
  return days.length
    ? best(
        days,
        (d) => d.list.length,
        (d) => entry(formatDate(d.day), formatPlural(d.list.length, 'clear')),
        say,
      )
    : reply('0')
}

// "40 days 3 h (before Hard 34-12)": the longest gap between consecutive clears of one mode.
export function longestWall(list: Clear[]) {
  const last = new Map<string, number>()
  const gaps = timed(list).flatMap((c) => {
    const before = last.get(c.mode)
    last.set(c.mode, c.at)
    return before === undefined ? [] : [{ ms: c.at - before, name: c.name }]
  })
  return best(
    gaps,
    (g) => g.ms,
    (g) => `${formatDuration(g.ms)} (before ${g.name})`,
  )
}
