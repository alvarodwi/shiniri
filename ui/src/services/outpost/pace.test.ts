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

describe('goalDate', () => {
  it('lands the goal at pace from today, rounded to a day', () => {
    // 4 levels at 2.6 days is 10.4 days.
    expect(goalDate(2.6, 816, 820, TODAY)).toBe('2026-12-22')
  })
  it('will not guess past 200 levels', () => {
    expect(goalDate(2.5, 816, 1016, TODAY)).toBe('2028-04-25')
    expect(goalDate(2.5, 816, 1017, TODAY)).toBeNull()
  })
})

describe('levelBy', () => {
  it('counts only whole levels the pace has reached by the date', () => {
    // 30 days at 2.5 is 12 levels; at 2.6 it is 11.5, so 11.
    expect(levelBy(2.5, 816, '2027-01-11', TODAY)).toBe(828)
    expect(levelBy(2.6, 816, '2027-01-11', TODAY)).toBe(827)
  })
  it('stays where you are today', () => {
    expect(levelBy(2.5, 816, TODAY, TODAY)).toBe(816)
  })
})

describe('paceHorizon', () => {
  it('is the day the pace adds 200 levels', () => {
    expect(paceHorizon(2.5, TODAY)).toBe('2028-04-25')
    expect(levelBy(2.5, 816, paceHorizon(2.5, TODAY), TODAY)).toBe(1016)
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
  it('counts from a Profile reading newer than the last milestone', () => {
    // 821 read two days ago: 821 by now, so a lagging log isn't read as ahead.
    const reading = { date: '2026-12-10', level: 821 }
    expect(behind(history, 2.5, 821, 0, TODAY, reading)).toEqual({
      expected: 821,
      levels: 0,
      backed: 0,
    })
  })
  it('ignores a Profile reading older than the last milestone', () => {
    const reading = { date: '2026-11-20', level: 810 }
    expect(behind(history, 2.5, 816, 2, TODAY, reading)).toEqual({
      expected: 819,
      levels: 3,
      backed: 2,
    })
  })
})
