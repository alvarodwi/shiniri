import { LEVEL_STEP } from '@/config/limits'
import type { LevelPoint } from '@/services/level/levelRows'
import {
  LABEL,
  RESOURCES,
  fundsTotal,
  levelUps,
  mapResources,
  needFor,
  oneHourBoxes,
  total,
  type Counts,
  type Mode,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import {
  MAX_LEVELS,
  behind,
  goalDate,
  levelBy,
  levelPace,
  paceHorizon,
} from '@/services/outpost/pace'
import { daysBetween } from '@/services/stats/rules'
import { prettyDate } from '@/utils/prettyDate'

// The level-up simulation's rules, read by LevelUpSim.vue: the Goal note from the costs, the Pace
// note from the level log. Pure; the component keeps the inputs, storage and the clock.

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
const plural = (x: number, one: string, many: string) => (x === 1 ? one : many)
const list = (rows: { r: Resource }[]) =>
  new Intl.ListFormat('en').format(rows.map((t) => LABEL[t.r]))

// What the reach line spends, by mode.
const SPENDING: Record<Mode, string> = {
  hand: 'What you have now',
  boxes: 'What you have with the boxes',
  funds: 'What you have with boxes and funds',
}

// The next milestone (every fifth level) above where you stand.
export const nextMilestone = (l: number | null) => (l === null ? null : l + 5 - (l % 5))

export type GoalState = 'noGoal' | 'reached' | 'unpriced' | 'ready'

export function simGoal(input: {
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Counts
  hand: Rates
  mode: Mode
  synchro: number
  goal: number | null
}) {
  const { costs, rates, counts, hand, mode, synchro, goal } = input
  const worth = (sum: typeof total) => mapResources((r) => (rates ? sum(rates, counts, r) : 0))
  const boxes = worth(total)
  const funds = worth(fundsTotal)
  // What the results spend: the hand, plus the boxes and then the investment funds as far as picked.
  const have = mapResources(
    (r) => hand[r] + (mode === 'hand' ? 0 : boxes[r]) + (mode === 'funds' ? funds[r] : 0),
  )
  const need = goal === null ? null : needFor(costs, synchro, goal)
  // The boxes that cover a shortfall, "more" once boxes or funds are already counted; no break inside "1H box".
  const boxText = (count: number) =>
    `≈ ${n(count)} ${mode === 'hand' ? '' : 'more '}1H\u00a0${plural(count, 'box', 'boxes')}`
  // Per resource: what the goal needs, what you'd have, the signed gap, and the 1H boxes that close it.
  const rows = need
    ? RESOURCES.map((r) => {
        const gap = have[r] - need[r]
        const boxes1h = rates ? oneHourBoxes(-gap, rates, r) : null
        return {
          r,
          need: need[r],
          hand: hand[r],
          boxes: boxes[r],
          funds: funds[r],
          have: have[r],
          gap,
          boxes1h,
          boxText: boxes1h === null ? null : boxText(boxes1h),
        }
      })
    : []
  const short = rows.filter((t) => t.gap < 0)
  const coveredRows = rows.filter((t) => t.gap >= 0)
  const state: GoalState =
    goal === null ? 'noGoal' : goal <= synchro ? 'reached' : !need ? 'unpriced' : 'ready'

  // Where spending everything, a level at a time, stops, and why: two sentences, one line each.
  const run = levelUps(costs, synchro, have)
  const to = synchro + run.levels
  const reach = {
    levels: run.levels,
    where: run.levels
      ? `${SPENDING[mode]} gets you to level ${to} (+${run.levels}).`
      : `${SPENDING[mode]} leaves you at level ${to}.`,
    // A resource name never breaks across lines.
    why:
      run.stoppedBy === 'table'
        ? 'The level table ends there.'
        : `${LABEL[run.stoppedBy].replace(' ', '\u00a0')} runs out first.`,
  }

  return {
    state,
    rows,
    short,
    // One line on whether the goal is within reach, so the figures below read as its evidence.
    verdict: !short.length
      ? 'You have enough.'
      : short.length === RESOURCES.length
        ? 'Short on all three.'
        : `Short on ${list(short)}.`,
    // Covered resources need no row of their own; one line names them with what's left over.
    covered: !coveredRows.length
      ? null
      : coveredRows.length === RESOURCES.length
        ? `All covered, with ${coveredRows.map((t) => `${n(t.gap)} ${LABEL[t.r]}`).join(', ')} to spare.`
        : `${list(coveredRows)} covered.`,
    reach,
  }
}

// A date a pace can answer for, from today on.
export const isDay = (v: unknown, today: string): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today

// The levels the pace table lists: the next five, then six from the next block of twenty.
function tableLevels(last: number) {
  const block = Math.ceil((last + 1) / 20) * 20 + 1
  // A hand-typed last level can put the block inside the next five.
  const first = block > last + 5 ? block : block + 20
  return [
    ...Array.from({ length: 5 }, (_, i) => last + 1 + i),
    ...Array.from({ length: 6 }, (_, i) => first + i * 20),
  ]
}

// The goal, the levels ahead and one looked up, read through the level-up pace. Every projection
// counts from the last logged milestone, as the sheet's estimate does (ADR 0024). Null without a pace.
export function simPace(input: {
  history: LevelPoint[]
  today: string
  synchro: number
  goal: number | null
  // What the lookup row was last given: a level, or a date as ISO text.
  lookup: number | string | null
}) {
  const { history, today, synchro, goal, lookup } = input
  const pace = levelPace(history)
  const last = history.at(-1)
  if (!pace || !last) return null

  // The year only once it isn't this one.
  const shortDate = (iso: string) => prettyDate(iso).replace(` ${today.slice(0, 4)}`, '')

  const goalLine = (() => {
    if (goal === null || goal <= synchro || goal <= last.level) return null
    const date = goalDate(pace, last, goal)
    if (date === null) return `Level ${goal} is too far out to guess.`
    const late = daysBetween(date, today)
    return late > 0
      ? `Around ${shortDate(date)} at your pace, overdue by ${late} ${plural(late, 'day', 'days')}.`
      : `Around ${shortDate(date)} at your pace.`
  })()

  // Where you stand against the pace. Levels land in jumps, so one interval without one is only
  // due, not behind.
  const short = behind(history, pace, synchro, today)!.levels
  const verdict =
    short > 1
      ? `${short} behind pace.`
      : short === 1
        ? 'Due a level-up.'
        : short === 0
          ? 'Right on pace.'
          : `About ${-short} ahead of pace.`

  // The lookup row: whichever of the two was given, and the other when it is in range.
  const [minLevel, maxLevel] = [last.level + 1, last.level + MAX_LEVELS]
  const maxDate = paceHorizon(pace, last)
  const found =
    typeof lookup === 'number'
      ? {
          level: lookup,
          date: lookup >= minLevel ? goalDate(pace, last, lookup) : null,
        }
      : {
          level: isDay(lookup, today) && lookup <= maxDate ? levelBy(pace, last, lookup) : null,
          date: lookup,
        }
  const inRange = found.level !== null && found.date !== null

  return {
    goalLine,
    behind: short > 1,
    verdict,
    lastLine: `Last logged: ${last.level} on ${shortDate(last.date)}`,
    stepLine: `${LEVEL_STEP} levels take you ${(pace * LEVEL_STEP).toFixed(2)} days on average`,
    levelLine: `1 level: ${pace.toFixed(2)} days`,
    rows: tableLevels(last.level).map((level) => {
      const date = goalDate(pace, last, level)!
      return {
        plus: level - last.level,
        level,
        date: shortDate(date),
        days: daysBetween(today, date),
      }
    }),
    lookup: {
      ...found,
      days: inRange ? daysBetween(today, found.date!) : null,
      minLevel,
      maxLevel,
      maxDate,
      rangeLine: inRange
        ? null
        : `Type a level from ${minLevel} to ${maxLevel}, or pick a day from today up to ${prettyDate(maxDate)}.`,
    },
  }
}
