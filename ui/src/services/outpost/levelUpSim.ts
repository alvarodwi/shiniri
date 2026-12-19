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
import { behind, goalDate, levelBy, levelPace, paceHorizon } from '@/services/outpost/pace'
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

// The goal and a date read through the level-up pace. Every projection counts from the last logged
// milestone, as the sheet's estimate does (ADR 0024). Null without a pace.
export function simPace(input: {
  history: LevelPoint[]
  today: string
  synchro: number
  goal: number | null
  byDate: string
  // The levels the reach pays for, part of being behind schedule.
  reachLevels: number
}) {
  const { history, today, synchro, goal, byDate, reachLevels } = input
  const pace = levelPace(history, today)
  const anchor = history.at(-1)
  if (!pace || !anchor) return null

  // The goal's day, split for the Pace note's head, or 'far' past the cap.
  const when = (() => {
    if (goal === null || goal <= synchro || goal <= anchor.level) return null
    const d = goalDate(pace.days, anchor, goal)
    if (d === null) return 'far' as const
    const [day, month, year] = prettyDate(d).split(' ')
    return {
      day: `${day}\u00a0${month}`,
      // The year only once it isn't this one.
      year: year === today.slice(0, 4) ? '' : year!,
      days: daysBetween(today, d),
    }
  })()
  const goalLine =
    when === null
      ? null
      : when === 'far'
        ? `Level ${goal} is too far out to guess.`
        : when.days < 0
          ? `Level ${goal} at your pace, overdue by ${-when.days} ${plural(-when.days, 'day', 'days')}.`
          : `Level ${goal} at your pace, in ~${when.days} ${plural(when.days, 'day', 'days')}.`

  // Where you stand against the pace, as the Pace note's verdict. Levels land in jumps, so one
  // interval without one is only due, not behind.
  const schedule = behind(history, pace.days, synchro, reachLevels, today)
  const lag = schedule && {
    ...schedule,
    behind: schedule.levels > 1,
    verdict:
      schedule.levels > 1
        ? `${schedule.levels} behind pace.`
        : schedule.levels === 1
          ? 'Due a level-up.'
          : schedule.levels === 0
            ? 'Right on pace.'
            : `About ${-schedule.levels} ahead of pace.`,
  }
  const lagLine = lag?.behind
    ? `About ${lag.expected} by now${lag.backed ? `; your stock covers ${lag.backed}` : ''}.`
    : null

  // A date the pace can answer for: today up to the day it adds the capped levels.
  const maxDate = paceHorizon(pace.days, anchor)
  return {
    paceLine: `≈ ${pace.days.toFixed(1)} days a level, ${pace.window}.`,
    when,
    goalLine,
    lag,
    lagLine,
    maxDate,
    byLevel: isDay(byDate, today) && byDate <= maxDate ? levelBy(pace.days, anchor, byDate) : null,
  }
}
