import { describe, expect, it } from 'vitest'

import { moldCeiling, simulate } from './simulate'

// 2026-12-14 is a Monday, so 15 is Tuesday, 16 Wednesday, 18 Friday, 20 Sunday, 22 Tuesday.
const base = {
  tower: 'Elysion',
  perfect: false,
  floor: 0,
  shards: 0,
  cap: 1550,
  start: '2026-12-15',
  n: 10,
}

describe('simulate', () => {
  it('climbs 3 floors on each open day and counts 1 shard a floor, 5 on every 5th', () => {
    // Tue: floors 1-3 = 3 shards. Fri: floors 4-6 = 1 + 5 + 1 = 7, so 10 on Friday.
    expect(simulate(base)).toEqual({ kind: 'on', date: '2026-12-18', days: 3, floor: 6 })
  })

  it('reads reached when the shards already held cover N', () => {
    expect(simulate({ ...base, shards: 10 })).toEqual({ kind: 'reached' })
  })

  it('counts the start day when it is an open day, and skips a closed one', () => {
    expect(simulate({ ...base, n: 3 })).toEqual({
      kind: 'on',
      date: '2026-12-15',
      days: 0,
      floor: 3,
    })
    // Monday is closed to Elysion: the first clears are on Tuesday.
    expect(simulate({ ...base, n: 3, start: '2026-12-14' })).toEqual({
      kind: 'on',
      date: '2026-12-15',
      days: 1,
      floor: 3,
    })
  })

  it('gives Perfect shards only on every 20th floor, or 30th in Pilgrim', () => {
    // Floors 19-21 on Tuesday include floor 20.
    expect(simulate({ ...base, perfect: true, floor: 18, n: 5 })).toEqual({
      kind: 'on',
      date: '2026-12-15',
      days: 0,
      floor: 20,
    })
    // Floors 29-31 hold no multiple of 20; floor 40 comes on the 4th open day (Tue 22).
    expect(simulate({ ...base, perfect: true, floor: 28, n: 5 })).toEqual({
      kind: 'on',
      date: '2026-12-22',
      days: 7,
      floor: 40,
    })
    // Pilgrim opens Wednesday, and floors 29-31 hold its 30th.
    expect(
      simulate({ ...base, tower: 'Pilgrim', perfect: true, floor: 28, n: 5, start: '2026-12-16' }),
    ).toEqual({ kind: 'on', date: '2026-12-16', days: 0, floor: 30 })
  })

  it('stops at the cap and reports the shards reachable there', () => {
    // Floors 1549 and 1550 give 1 + 5; the third clear of the day has no floor left.
    expect(simulate({ ...base, floor: 1548, n: 100 })).toEqual({ kind: 'capped', shards: 6 })
  })
})

describe('moldCeiling', () => {
  it('adds the shards held to every floor up to the cap, in whole molds', () => {
    // Floors 1-20: 16 plain + 4 fives = 36 shards; 14 held makes exactly 50.
    expect(moldCeiling({ ...base, cap: 20, shards: 14 })).toBe(1)
    expect(moldCeiling({ ...base, cap: 20, shards: 13 })).toBe(0)
    // Perfect gives 5 on every 20th floor (30th in Pilgrim): floors 1-60 hold 3 of them.
    expect(moldCeiling({ ...base, perfect: true, cap: 60, shards: 35 })).toBe(1)
    expect(moldCeiling({ ...base, tower: 'Pilgrim', perfect: true, cap: 60, shards: 40 })).toBe(1)
  })
})
