import { describe, expect, it } from 'vitest'

import { behind, goalDate, paceHorizon, levelBy, levelPace } from './pace'

const TODAY = '2026-12-12'

describe('levelPace', () => {
  it('reads days per level over the last 90 days, from the milestone before the window', () => {
    // 800 on 1 Aug is before the window, so the stretch runs 1 Aug to 1 Dec: 122 days for 20 levels.
    const history = [
      { date: '2026-01-01', level: 700 },
      { date: '2026-08-01', level: 800 },
      { date: '2026-10-01', level: 810 },
      { date: '2026-12-01', level: 820 },
    ]
    expect(levelPace(history, TODAY)).toEqual({ days: 6.1, window: 'last 90 days' })
  })
  it('falls back to all time when nothing was logged in the last 90 days', () => {
    const history = [
      { date: '2026-01-01', level: 700 },
      { date: '2026-06-01', level: 760 },
    ]
    // 151 days for 60 levels.
    expect(levelPace(history, TODAY)).toEqual({ days: 151 / 60, window: 'all time' })
  })
  it('has no pace with fewer than two milestones', () => {
    expect(levelPace([], TODAY)).toBeNull()
    expect(levelPace([{ date: '2026-12-01', level: 820 }], TODAY)).toBeNull()
  })
})

// The last logged milestone every projection counts from.
const LAST = { date: '2026-12-04', level: 815 }

describe('goalDate', () => {
  it('lands the goal at pace from the last milestone, rounded to a day', () => {
    // 6 levels at 2.28 days is 13.68 days, so 18 Dec, not counted from today.
    expect(goalDate(2.28, LAST, 821)).toBe('2026-12-18')
  })
  it('can land before today when the pace has slipped', () => {
    expect(goalDate(2.28, LAST, 817)! < TODAY).toBe(true)
  })
  it('will not guess past 200 levels', () => {
    expect(goalDate(2.5, LAST, 1015)).toBe('2028-04-17')
    expect(goalDate(2.5, LAST, 1016)).toBeNull()
  })
})

describe('levelBy', () => {
  it('counts only whole levels the pace has reached by the date', () => {
    // 30 days at 2.5 is 12 levels; at 2.6 it is 11.5, so 11.
    expect(levelBy(2.5, LAST, '2027-01-03')).toBe(827)
    expect(levelBy(2.6, LAST, '2027-01-03')).toBe(826)
  })
  it('stays at the milestone on its own day', () => {
    expect(levelBy(2.5, LAST, LAST.date)).toBe(815)
  })
})

describe('paceHorizon', () => {
  it('is the day the pace adds 200 levels to the milestone', () => {
    expect(paceHorizon(2.5, LAST)).toBe('2028-04-17')
    expect(levelBy(2.5, LAST, paceHorizon(2.5, LAST))).toBe(1015)
  })
})

describe('behind', () => {
  // 815 logged ten days ago at 2.5 days a level: about 819 by now.
  const history = [
    { date: '2026-11-01', level: 800 },
    { date: '2026-12-02', level: 815 },
  ]
  it('counts from the newest milestone, and the stock backs part of the gap', () => {
    expect(behind(history, 2.5, 816, 2, TODAY)).toEqual({ expected: 819, levels: 3, backed: 2 })
  })
  it('never backs more levels than are missing', () => {
    expect(behind(history, 2.5, 816, 7, TODAY)).toEqual({ expected: 819, levels: 3, backed: 3 })
  })
  it('reads ahead of pace as negative, with nothing to back', () => {
    expect(behind(history, 2.5, 821, 4, TODAY)).toEqual({ expected: 819, levels: -2, backed: 0 })
  })
  it('has nothing to count from without a milestone', () => {
    expect(behind([], 2.5, 816, 2, TODAY)).toBeNull()
  })
})
