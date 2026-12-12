import { towerGain } from '@/services/molds/moldRows'
import { addDays, daysBetween } from '@/services/stats/rules'
import { DAILY_LIMIT, OPEN } from '@/services/tower/rotation'

export type Sim =
  | { kind: 'reached' } // the shards held already cover N
  | { kind: 'on'; date: string; days: number; floor: number } // N is reached clearing `floor` on `date`, `days` after `start`
  | { kind: 'capped'; shards: number } // the cap comes first; `shards` is what the tower holds there

export const SHARDS_PER_MOLD = 50

// Whole molds a tower can ever give: what it holds plus every floor from `floor` to the cap.
export function moldCeiling(a: {
  tower: string
  perfect: boolean
  floor: number
  shards: number
  cap: number
}): number {
  return Math.floor((a.shards + towerGain(a.tower, a.perfect, a.floor, a.cap)) / SHARDS_PER_MOLD)
}

// Every open day from `start` on (itself included) is fully cleared: DAILY_LIMIT floors a day, each
// adding what towerGain says. No future cap raises are modelled.
export function simulate(a: {
  tower: string
  perfect: boolean
  floor: number
  shards: number
  cap: number
  start: string
  n: number
}): Sim {
  let { floor, shards } = a
  if (shards >= a.n) return { kind: 'reached' }
  for (let day = a.start; floor < a.cap; day = addDays(day, 1)) {
    if (!OPEN[a.tower].includes(new Date(day).getUTCDay())) continue
    // A floor at a time, so the floor that crosses N is exact.
    for (const to = Math.min(floor + DAILY_LIMIT, a.cap); floor < to; floor++) {
      shards += towerGain(a.tower, a.perfect, floor, floor + 1)
      if (shards >= a.n)
        return { kind: 'on', date: day, days: daysBetween(a.start, day), floor: floor + 1 }
    }
  }
  return { kind: 'capped', shards }
}
