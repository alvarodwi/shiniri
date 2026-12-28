import type { LevelPoint } from '@/services/level/levelRows'
import { daysPerLevel } from '@/services/stats/levelFacts'
import { addDays, daysBetween } from '@/services/stats/rules'

// Days per synchro level over the whole log, as the sheet averages it. Null until a level took time.
export const levelPace = (history: LevelPoint[]): number | null =>
  daysPerLevel(
    history.map((p) => ({ day: p.date, level: p.level })),
    () => true,
  ).pace || null

// Past this many levels a pace is no longer a guess worth showing.
export const MAX_LEVELS = 200

// Every projection counts from the last logged milestone, as the sheet's own estimate does, so
// unlogged level-ups and a typed synchro level never move a date. The part-day is dropped, as the
// sheet drops it.

// Keeps float error (2.9999999 for 3) from dropping a whole day.
const EPSILON = 1e-6

// The day the pace reaches the goal from the milestone, or null past the cap.
export const goalDate = (pace: number, from: LevelPoint, goal: number) =>
  goal - from.level > MAX_LEVELS
    ? null
    : addDays(from.date, Math.floor((goal - from.level) * pace + EPSILON))

// The highest level whose goalDate is on or before a date: the last one landing before the next day.
export const levelBy = (pace: number, from: LevelPoint, date: string) =>
  from.level + Math.ceil((daysBetween(from.date, date) + 1 - EPSILON) / pace) - 1

// The furthest date worth asking about: where the pace adds the capped number of levels.
export const paceHorizon = (pace: number, from: LevelPoint) =>
  goalDate(pace, from, from.level + MAX_LEVELS)!

// Where the pace puts you today, and how many levels short of it you stand (negative when ahead).
export function behind(history: LevelPoint[], pace: number, synchro: number, today: string) {
  const last = history.at(-1)
  if (!last) return null
  const expected = levelBy(pace, last, today)
  return { expected, levels: expected - synchro }
}
