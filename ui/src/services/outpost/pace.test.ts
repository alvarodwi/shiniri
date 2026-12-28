import { describe, expect, it } from 'vitest'

import { behind, goalDate, levelBy, levelPace, paceHorizon } from './pace'

describe('levelPace', () => {
  it('averages days per level over the whole log', () => {
    // 334 days for 120 levels, whatever the last 90 days did.
    const history = [
      { date: '2026-01-01', level: 700 },
      { date: '2026-08-01', level: 800 },
      { date: '2026-12-01', level: 820 },
    ]
    expect(levelPace(history)).toBe(334 / 120)
  })
  it('has no pace with fewer than two milestones', () => {
    expect(levelPace([])).toBeNull()
    expect(levelPace([{ date: '2026-12-01', level: 820 }])).toBeNull()
  })
})

// The sheet's own numbers: 11.41 days for five levels, counted from the last logged milestone.
const LAST = { date: '2026-12-18', level: 820 }
const PACE = 11.41 / 5

describe('goalDate', () => {
  it("lands on the sheet's dates, the part-day dropped", () => {
    expect(goalDate(PACE, LAST, 821)).toBe('2026-12-20')
    expect(goalDate(PACE, LAST, 841)).toBe('2027-02-03')
    expect(goalDate(PACE, LAST, 1001)).toBe('2028-02-04')
  })
  it('keeps a whole number of days whole', () => {
    // 41 / 20 * 60 is a hair under 123 in floats.
    expect((41 / 20) * 60).toBeLessThan(123)
    expect(goalDate(41 / 20, LAST, 880)).toBe('2027-04-20')
  })
  it('will not guess past 200 levels', () => {
    expect(goalDate(2.5, LAST, 1020)).toBe('2028-05-01')
    expect(goalDate(2.5, LAST, 1021)).toBeNull()
  })
})

describe('levelBy', () => {
  it('gives back the level whose date it is given', () => {
    for (const pace of [PACE, 2.5, 3, 41 / 20, 7 / 3])
      for (let level = 821; level <= 1020; level++)
        expect(levelBy(pace, LAST, goalDate(pace, LAST, level)!), `${level} at ${pace}`).toBe(level)
  })
  it('stays on a level until the day the next one lands', () => {
    // 821 lands on 20 Dec and 822 on 22 Dec.
    expect(levelBy(PACE, LAST, '2026-12-19')).toBe(820)
    expect(levelBy(PACE, LAST, '2026-12-21')).toBe(821)
    expect(levelBy(PACE, LAST, '2026-12-22')).toBe(822)
  })
  it('stays at the milestone on its own day', () => {
    expect(levelBy(PACE, LAST, LAST.date)).toBe(820)
  })
})

describe('paceHorizon', () => {
  it('is the day the pace adds 200 levels to the milestone', () => {
    expect(paceHorizon(2.5, LAST)).toBe('2028-05-01')
    expect(levelBy(2.5, LAST, paceHorizon(2.5, LAST))).toBe(1020)
  })
})

describe('behind', () => {
  // 815 logged ten days ago at 2.5 days a level: 819 by now.
  const TODAY = '2026-12-12'
  const history = [
    { date: '2026-11-01', level: 800 },
    { date: '2026-12-02', level: 815 },
  ]
  it('counts from the newest milestone', () => {
    expect(behind(history, 2.5, 816, TODAY)).toEqual({ expected: 819, levels: 3 })
  })
  it('reads ahead of pace as negative', () => {
    expect(behind(history, 2.5, 821, TODAY)).toEqual({ expected: 819, levels: -2 })
  })
  it('has nothing to count from without a milestone', () => {
    expect(behind([], 2.5, 816, TODAY)).toBeNull()
  })
})
