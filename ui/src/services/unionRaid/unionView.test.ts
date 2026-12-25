import { describe, expect, it } from 'vitest'

import { bossRows, memberRows, toHits, toSeasons } from './unionView'

import { UNION_RAID_TAB, UNION_SEASON_TAB } from '@/config/sheets'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

const raid = (rows: ReadCell[][]) => table(UNION_RAID_TAB.headers.join(' '), rows)
const season = (rows: ReadCell[][]) => table(UNION_SEASON_TAB.headers.join(' '), rows)

// season day mode level step boss bossElement memberId nickname damage finalHit slot1..5
const row = (
  season: number,
  day: number,
  mode: string,
  level: number,
  step: number,
  boss: string,
  id: string,
  nick: string,
  damage: number,
  final = false,
) => [
  season,
  day,
  mode,
  level,
  step,
  boss,
  'Fire',
  id,
  nick,
  damage,
  final,
  'Rapi',
  'Anis',
  '',
  '',
  '',
]

const hits = toHits(
  raid([
    row(46, 2, 'hard', 1, 2, 'B', '1', 'VAROA', 100),
    row(46, 2, 'hard', 1, 1, 'A', '2', 'LONE', 300, true),
    row(46, 1, 'hard', 1, 1, 'A', '1', 'VAROA', 50),
    row(46, 1, 'normal', 1, 1, 'A', '1', 'VAROA', 9),
    row(45, 1, 'hard', 1, 1, 'A', '3', 'OLD', 1),
    ['', '', '', '', '', '', '', '', '', '', ''], // blank row
  ]),
)

describe('toHits', () => {
  it('skips blank rows and reads squad, weakness and the final flag', () => {
    expect(hits).toHaveLength(5)
    const h = hits.find((x) => x.nickname === 'LONE')!
    expect(h.final).toBe(true)
    expect(h.weakness).toBe('Water') // a Fire boss is weak to Water
    expect(h.squad).toEqual(['Rapi', 'Anis'])
  })
})

describe('memberRows', () => {
  it('ranks by damage in the season and mode, and marks the owner', () => {
    const rows = memberRows(hits, 46, 'hard')
    expect(rows.map((r) => [r.nickname, r.damage, r.best])).toEqual([
      ['LONE', 300, 300],
      ['VAROA', 150, 100],
    ])
    expect(rows.find((r) => r.nickname === 'VAROA')?.mine).toBe(true)
    expect(rows[1].hits).toHaveLength(2)
  })
  it('is empty for a mode with no hits', () => {
    expect(memberRows(hits, 45, 'normal')).toEqual([])
  })
})

describe('bossRows', () => {
  it('orders hard by level then step and sorts hitters biggest first', () => {
    const rows = bossRows(hits, 46, 'hard')
    expect(rows.map((r) => r.boss)).toEqual(['A', 'B'])
    expect(rows[0].damage).toBe(350)
    expect(rows[0].finalBy).toBe('LONE')
    expect(rows[0].hits.map((h) => h.damage)).toEqual([300, 50])
  })
})

describe('toSeasons', () => {
  it('reads progress, leaving blank numbers null', () => {
    const [s] = toSeasons(season([[46, '2026-10-30', '2026-11-05', 'Hard', 4, '', '', 1000]]))
    expect(s).toMatchObject({
      season: 46,
      mode: 'hard',
      level: 4,
      bossesDown: null,
      damageDealt: 1000,
    })
    expect(s.start).toBe('2026-10-30')
  })
})
