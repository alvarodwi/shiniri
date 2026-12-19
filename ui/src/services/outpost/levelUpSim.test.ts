import { describe, expect, it } from 'vitest'

import { isDay, nextMilestone, simGoal, simPace } from './levelUpSim'
import { cleanCounts, type Rates } from './outpost'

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
    // The Pace note dates no goal here (see simPace), but the Goal note still reads short.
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

const TODAY = '2026-12-12'
// 6.1 days a level over the last 90 days (1 Aug to 1 Dec, 20 levels); the anchor is 820 on 1 Dec.
const HISTORY = [
  { date: '2026-01-01', level: 700 },
  { date: '2026-08-01', level: 800 },
  { date: '2026-10-01', level: 810 },
  { date: '2026-12-01', level: 820 },
]

const pace = (over: Partial<Parameters<typeof simPace>[0]> = {}) =>
  simPace({
    history: HISTORY,
    today: TODAY,
    synchro: 820,
    goal: 830,
    byDate: '2026-12-31',
    reachLevels: 0,
    ...over,
  })

describe('simPace', () => {
  it('has nothing to say without two milestones', () => {
    expect(pace({ history: HISTORY.slice(-1) })).toBeNull()
  })
  it('pencils the pace and its window', () => {
    expect(pace()!.paceLine).toBe('≈ 6.1 days a level, last 90 days.')
  })
  it('dates the goal from the last milestone, with the year once it is not this one', () => {
    const p = pace()!
    // 10 levels at 6.1 days is 61 days after 1 Dec.
    expect(p.when).toEqual({ day: '31\u00a0Jan', year: '2027', days: 50 })
    expect(p.goalLine).toBe('Level 830 at your pace, in ~50 days.')
  })
  it('drops this year and says one day', () => {
    const p = pace({ goal: 822 })!
    expect(p.when).toEqual({ day: '13\u00a0Dec', year: '', days: 1 })
    expect(p.goalLine).toBe('Level 822 at your pace, in ~1 day.')
  })
  it('reads a goal date already passed as overdue', () => {
    const p = pace({ goal: 821 })!
    expect(p.when).toEqual({ day: '7\u00a0Dec', year: '', days: -5 })
    expect(p.goalLine).toBe('Level 821 at your pace, overdue by 5 days.')
  })
  it('will not guess past 200 levels', () => {
    const p = pace({ goal: 1021 })!
    expect(p.when).toBe('far')
    expect(p.goalLine).toBe('Level 1021 is too far out to guess.')
  })
  it('dates no goal that is missing, already reached, or at or below the last milestone', () => {
    expect(pace({ goal: null })!.when).toBeNull()
    expect(pace({ goal: 820 })!.when).toBeNull()
    expect(pace({ goal: 818, synchro: 816 })!.when).toBeNull()
    // A typed synchro under the milestone: the goal is above you but not above the anchor.
    const p = pace({ synchro: 815, goal: 818 })!
    expect([p.when, p.goalLine]).toEqual([null, null])
  })
  it('reads one level short as only due, since levels land in jumps', () => {
    // The pace puts you at 821 by today.
    const p = pace()!
    expect(p.lag).toMatchObject({
      expected: 821,
      levels: 1,
      behind: false,
      verdict: 'Due a level-up.',
    })
    expect(p.lagLine).toBeNull()
  })
  it('is right on pace, or ahead of it', () => {
    expect(pace({ synchro: 821 })!.lag!.verdict).toBe('Right on pace.')
    expect(pace({ synchro: 823 })!.lag!.verdict).toBe('About 2 ahead of pace.')
  })
  it('is behind past one level, with the part the stock already pays for', () => {
    const p = pace({ synchro: 818, reachLevels: 2 })!
    expect(p.lag).toMatchObject({ levels: 3, backed: 2, behind: true, verdict: '3 behind pace.' })
    expect(p.lagLine).toBe('About 821 by now; your stock covers 2.')
    expect(pace({ synchro: 818 })!.lagLine).toBe('About 821 by now.')
  })
  it('reads the level a day brings, up to the horizon', () => {
    const p = pace()!
    // 200 levels at 6.1 days is 1,220 days after 1 Dec.
    expect(p.maxDate).toBe('2030-04-04')
    expect(p.byLevel).toBe(824)
    expect(pace({ byDate: '2030-04-05' })!.byLevel).toBeNull()
    expect(pace({ byDate: '2026-12-11' })!.byLevel).toBeNull()
    expect(pace({ byDate: 'soon' })!.byLevel).toBeNull()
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
    expect(isDay('2026-12-12', TODAY)).toBe(true)
    expect(isDay('2027-01-01', TODAY)).toBe(true)
    expect(isDay('2026-12-11', TODAY)).toBe(false)
    expect(isDay('2026-1-5', TODAY)).toBe(false)
    expect(isDay(20261212, TODAY)).toBe(false)
    expect(isDay(null, TODAY)).toBe(false)
  })
})
