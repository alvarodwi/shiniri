import { describe, expect, it } from 'vitest'

import { isDay, nextMilestone, simGoal, simPace } from './levelUpSim'
import { cleanCounts, type Rates } from './outpost'

import { addDays } from '@/services/stats/rules'

// A 1H box is worth 960 credits, 870 battle data and 87 core dust at these rates.
const RATES: Rates = { credits: 10, battleData: 10, coreDust: 1 }
// Levels 10 to 14 cost the same; the table has no row for 15, so it ends there.
const COSTS = new Map<number, Rates>(
  [10, 11, 12, 13, 14].map((l) => [l, { credits: 1000, battleData: 1000, coreDust: 100 }]),
)
const NO_BOXES = cleanCounts(null)

const goal = (over: Partial<Parameters<typeof simGoal>[0]> = {}) =>
  simGoal({
    costs: COSTS,
    rates: RATES,
    counts: NO_BOXES,
    hand: { credits: 2500, battleData: 2500, coreDust: 250 },
    mode: 'hand',
    synchro: 10,
    goal: 13,
    ...over,
  })

describe('simGoal', () => {
  it('asks for a goal when none is typed', () => {
    expect(goal({ goal: null }).state).toBe('noGoal')
  })
  it('has reached a goal at or below the synchro level', () => {
    expect(goal({ goal: 10 }).state).toBe('reached')
    expect(goal({ goal: 4 }).state).toBe('reached')
  })
  it('cannot price a goal past a gap in the level table', () => {
    expect(goal({ goal: 17 }).state).toBe('unpriced')
  })
  it('names a shortfall on all three, with the 1H boxes that close each', () => {
    const g = goal()
    expect(g.state).toBe('ready')
    expect(g.verdict).toBe('Short on all three.')
    expect(g.covered).toBeNull()
    expect(g.short.map((t) => [t.r, t.need, t.have, t.gap, t.boxes1h, t.boxText])).toEqual([
      ['coreDust', 300, 250, -50, 1, '≈ 1 1H\u00a0box'],
      ['battleData', 3000, 2500, -500, 1, '≈ 1 1H\u00a0box'],
      ['credits', 3000, 2500, -500, 1, '≈ 1 1H\u00a0box'],
    ])
  })
  it('names the one resource short and the two covered', () => {
    const g = goal({ hand: { credits: 5000, battleData: 5000, coreDust: 250 } })
    expect(g.verdict).toBe('Short on Core Dust.')
    expect(g.covered).toBe('Battle Data and Credits covered.')
  })
  it('prices a goal above a typed synchro level under the last milestone', () => {
    // The goal gets no date here (see simPace), but the Goal note still reads short.
    const costs = new Map<number, Rates>(
      [815, 816, 817].map((l) => [l, { credits: 1000, battleData: 1000, coreDust: 100 }]),
    )
    const g = goal({ costs, synchro: 815, goal: 818 })
    expect([g.state, g.verdict]).toEqual(['ready', 'Short on all three.'])
  })
  it('counts the boxes in and says "more" boxes once they are', () => {
    const counts = cleanCounts({ credits: { 1: 2 } })
    const g = goal({ counts, mode: 'boxes' })
    expect(g.verdict).toBe('Short on Core Dust and Battle Data.')
    expect(g.covered).toBe('Credits covered.')
    const credits = g.rows.find((t) => t.r === 'credits')!
    expect([credits.hand, credits.boxes, credits.have, credits.gap]).toEqual([
      2500, 1920, 4420, 1420,
    ])
    expect(g.short.find((t) => t.r === 'battleData')!.boxText).toBe('≈ 1 more 1H\u00a0box')
  })
  it('ignores the boxes when only what is in hand is picked', () => {
    const counts = cleanCounts({ credits: { 1: 2 } })
    expect(goal({ counts }).verdict).toBe('Short on all three.')
  })
  it('adds the funds on top of the boxes', () => {
    // One CG supply box opened as credits is a 3H box: 2,880.
    const counts = cleanCounts({ supply: { credits: 1 } })
    const credits = goal({ counts, mode: 'funds' }).rows.find((t) => t.r === 'credits')!
    expect([credits.funds, credits.have]).toEqual([2880, 5380])
  })
  it('plurals the 1H boxes', () => {
    const g = goal({ hand: { credits: 1000, battleData: 2500, coreDust: 250 } })
    expect(g.short.find((t) => t.r === 'credits')!.boxText).toBe('≈ 3 1H\u00a0boxes')
  })
  it('has enough when everything is covered, and says what is left over', () => {
    const g = goal({ hand: { credits: 10000, battleData: 10000, coreDust: 1000 } })
    expect(g.verdict).toBe('You have enough.')
    expect(g.short).toEqual([])
    expect(g.covered).toBe(
      'All covered, with 700 Core Dust, 7,000 Battle Data, 7,000 Credits to spare.',
    )
  })
  it('counts nothing for boxes and no 1H boxes without outpost rates', () => {
    const counts = cleanCounts({ credits: { 1: 2 } })
    const g = goal({ counts, mode: 'boxes', rates: undefined })
    expect(g.rows.map((t) => [t.boxes, t.boxes1h, t.boxText])).toEqual([
      [0, null, null],
      [0, null, null],
      [0, null, null],
    ])
  })
  it('reaches as far as spending everything goes, and says what ran out', () => {
    expect(goal().reach).toEqual({
      levels: 2,
      where: 'What you have now gets you to level 12 (+2).',
      why: 'Core\u00a0Dust runs out first.',
    })
  })
  it('reaches the end of the level table', () => {
    const g = goal({ hand: { credits: 10000, battleData: 10000, coreDust: 1000 }, mode: 'funds' })
    expect(g.reach).toEqual({
      levels: 5,
      where: 'What you have with boxes and funds gets you to level 15 (+5).',
      why: 'The level table ends there.',
    })
  })
  it('stays put when nothing pays for a level, whatever the goal', () => {
    const g = goal({ hand: { credits: 0, battleData: 0, coreDust: 0 }, goal: null })
    expect(g.reach).toEqual({
      levels: 0,
      where: 'What you have now leaves you at level 10.',
      why: 'Core\u00a0Dust runs out first.',
    })
  })
})

// The sheet's own numbers: 11.41 days for five levels, the last one logged on 18 Dec.
const TODAY = '2026-12-28'
const LAST_DAY = '2026-12-18'
const upTo = (level: number) => [
  { date: addDays(LAST_DAY, -1141), level: level - 500 },
  { date: LAST_DAY, level },
]

const pace = (over: Partial<Parameters<typeof simPace>[0]> = {}) =>
  simPace({
    history: upTo(820),
    today: TODAY,
    synchro: 820,
    goal: 841,
    lookup: '2027-01-27',
    ...over,
  })
const lookup = (value: number | string | null, last = 820) => {
  const { level, date, days, rangeLine } = pace({ history: upTo(last), lookup: value })!.lookup
  return { level, date, days, rangeLine }
}

describe('simPace', () => {
  it('has nothing to say without two milestones', () => {
    expect(pace({ history: upTo(820).slice(1) })).toBeNull()
  })
  it('names what it counts from and the average', () => {
    expect(pace()).toMatchObject({
      lastLine: 'Last logged: 820 on 18 Dec',
      stepLine: '5 levels take you 11.41 days on average',
      levelLine: '1 level: 2.28 days',
    })
  })

  it('dates the goal, with the year once it is not this one', () => {
    expect(pace()!.goalLine).toBe('Around 3 Feb 2027 at your pace.')
    expect(pace({ goal: 825 })!.goalLine).toBe('Around 29 Dec at your pace.')
  })
  it('reads a goal date already passed as overdue', () => {
    expect(pace({ goal: 821 })!.goalLine).toBe('Around 20 Dec at your pace, overdue by 8 days.')
    expect(pace({ goal: 824 })!.goalLine).toBe('Around 27 Dec at your pace, overdue by 1 day.')
    // The day itself isn't late.
    expect(pace({ goal: 824, today: '2026-12-27' })!.goalLine).toBe('Around 27 Dec at your pace.')
  })
  it('will not guess past 200 levels', () => {
    expect(pace({ goal: 1020 })!.goalLine).toMatch(/^Around /)
    expect(pace({ goal: 1021 })!.goalLine).toBe('Level 1021 is too far out to guess.')
  })
  it('dates no goal that is missing, already reached, or at or below the last milestone', () => {
    expect(pace({ goal: null })!.goalLine).toBeNull()
    expect(pace({ goal: 822, synchro: 822 })!.goalLine).toBeNull()
    // A typed synchro under the milestone: the goal is above you but not above the anchor.
    expect(pace({ goal: 818, synchro: 815 })!.goalLine).toBeNull()
  })

  it('says how far behind or ahead you are, one level short being only due', () => {
    // 824 landed yesterday, so the table has four rows up to today.
    const verdict = (synchro: number) => pace({ synchro })!.verdict
    expect(verdict(820)).toBe('4 behind pace.')
    expect(verdict(823)).toBe('Due a level-up.')
    expect(verdict(824)).toBe('Right on pace.')
    expect(verdict(826)).toBe('About 2 ahead of pace.')
    expect([820, 823, 824, 826].map((synchro) => pace({ synchro })!.behind)).toEqual([
      true,
      false,
      false,
      false,
    ])
    expect(pace()!.rows.filter((r) => r.days <= 0)).toHaveLength(4)
  })

  it("lists the sheet's rows", () => {
    expect(pace()!.rows.map((r) => [r.plus, r.level, r.date, r.days])).toEqual([
      [1, 821, '20 Dec', -8],
      [2, 822, '22 Dec', -6],
      [3, 823, '24 Dec', -4],
      [4, 824, '27 Dec', -1],
      [5, 825, '29 Dec', 1],
      [21, 841, '3 Feb 2027', 37],
      [41, 861, '21 Mar 2027', 83],
      [61, 881, '6 May 2027', 129],
      [81, 901, '20 Jun 2027', 174],
      [101, 921, '5 Aug 2027', 220],
      [121, 941, '20 Sept 2027', 266],
    ])
  })
  it('starts the far rows at the next block of twenty, and shows no level twice', () => {
    const levels = (last: number) => pace({ history: upTo(last) })!.rows.map((r) => r.level)
    expect(levels(835)).toEqual([836, 837, 838, 839, 840, 841, 861, 881, 901, 921, 941])
    expect(levels(840)).toEqual([841, 842, 843, 844, 845, 861, 881, 901, 921, 941, 961])
    // Typed by hand: 841 is already one of the next five.
    expect(levels(837)).toEqual([838, 839, 840, 841, 842, 861, 881, 901, 921, 941, 961])
  })

  it('looks up the date of a level', () => {
    expect(lookup(1001)).toEqual({ level: 1001, date: '2028-02-04', days: 403, rangeLine: null })
    expect(lookup(821)).toEqual({ level: 821, date: '2026-12-20', days: -8, rangeLine: null })
  })
  it('looks up the highest level by a date, which stays as picked', () => {
    // 841 lands on 3 Feb and 842 on 5 Feb.
    expect(lookup('2027-02-04')).toEqual({
      level: 841,
      date: '2027-02-04',
      days: 38,
      rangeLine: null,
    })
    expect(lookup(lookup(841).date).level).toBe(841)
    // Nothing has landed by today yet: the last logged level.
    const fresh = pace({ today: LAST_DAY, lookup: LAST_DAY })!
    expect(fresh.lookup).toMatchObject({ level: 820, days: 0, rangeLine: null })
  })
  it('names the range when the level or the date is out of it', () => {
    const rangeLine = 'Type a level from 821 to 1020, or pick a day from today up to 18 Mar 2028.'
    for (const level of [820, 1021])
      expect(lookup(level)).toEqual({ level, date: null, days: null, rangeLine })
    for (const date of ['2026-12-27', '2028-03-19'])
      expect(lookup(date)).toEqual({ level: null, date, days: null, rangeLine })
    expect(lookup(null)).toEqual({ level: null, date: null, days: null, rangeLine })
    expect(lookup(1020).date).toBe('2028-03-18')
    expect(lookup('2028-03-18').level).toBe(1020)
  })
  it('moves the highest level with the log', () => {
    expect(pace()!.lookup.maxLevel).toBe(1020)
    expect(pace({ history: upTo(825) })!.lookup.maxLevel).toBe(1025)
    expect(lookup(1025, 825).rangeLine).toBeNull()
  })
})

describe('nextMilestone', () => {
  it('is the next fifth level above, even from a milestone', () => {
    expect(nextMilestone(812)).toBe(815)
    expect(nextMilestone(815)).toBe(820)
    expect(nextMilestone(null)).toBeNull()
  })
})

describe('isDay', () => {
  it('takes an ISO day from today on', () => {
    expect(isDay('2026-12-28', TODAY)).toBe(true)
    expect(isDay('2027-01-01', TODAY)).toBe(true)
    expect(isDay('2026-12-27', TODAY)).toBe(false)
    expect(isDay('2026-1-5', TODAY)).toBe(false)
    expect(isDay(20261228, TODAY)).toBe(false)
    expect(isDay(null, TODAY)).toBe(false)
  })
})
