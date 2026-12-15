import type { LevelPoint } from '@/services/level/levelRows'
import { daysPerLevel } from '@/services/stats/levelFacts'
import { addDays, daysBetween } from '@/services/stats/rules'

const WINDOW_DAYS = 90

export type Pace = { days: number; window: 'last 90 days' | 'all time' }

// Days per synchro level, as the Level-up pace fact counts it: the last 90 days, else all time.
export function levelPace(history: LevelPoint[], today: string): Pace | null {
  const list = history.map((p) => ({ day: p.date, level: p.level }))
  const from = addDays(today, -WINDOW_DAYS)
  const recent = daysPerLevel(list, (m) => m.day > from).pace
  if (recent !== null) return { days: recent, window: 'last 90 days' }
  const all = daysPerLevel(list, () => true).pace
  return all === null ? null : { days: all, window: 'all time' }
}

// Past this many levels a pace is no longer a guess worth showing.
const MAX_LEVELS = 200

// Every projection counts from the last logged milestone, as the sheet's own estimate does, so
// unlogged level-ups and a typed synchro level never move a date.

// The day the pace reaches the goal from the milestone, or null past the cap.
export const goalDate = (pace: number, from: LevelPoint, goal: number) =>
  goal - from.level > MAX_LEVELS ? null : addDays(from.date, Math.round((goal - from.level) * pace))

// The level the pace brings by a date, in whole levels.
export const levelBy = (pace: number, from: LevelPoint, date: string) =>
  from.level + Math.floor(daysBetween(from.date, date) / pace)

// The furthest date worth asking about: where the pace adds the capped number of levels.
export const paceHorizon = (pace: number, from: LevelPoint) =>
  addDays(from.date, Math.floor(MAX_LEVELS * pace))

// Where the pace puts you today; how many levels short of it you stand (negative when ahead); and
// how many of those the stock's reach already pays for.
export function behind(
  history: LevelPoint[],
  pace: number,
  synchro: number,
  reach: number,
  today: string,
) {
  const last = history.at(-1)
  if (!last) return null
  const expected = levelBy(pace, last, today)
  const levels = expected - synchro
  return { expected, levels, backed: Math.max(0, Math.min(reach, levels)) }
}
