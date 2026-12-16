import { describe, expect, it } from 'vitest'

import { buildModes } from './modes'

import { PROFILE_TAB } from '@/config/sheets'
import { table } from '@/services/sheets/testTables'

const head = [...PROFILE_TAB.headers]
const row = (cells: Record<string, string | number>) => head.map((h) => String(cells[h] ?? ''))
// Profile rows in header order; no Mold rows.
const build = (profile: string[][], today: string) =>
  buildModes({ Mold: {}, Profile: table(head.join(' '), profile) }, today)
// Every tower at floor 100 on the calibration day (2026-12-02), so shards can be derived for all.
const calibration = row({
  date: '2026-12-02',
  elysionTower: 100,
  missilisTower: 100,
  tetraTower: 100,
  pilgrimTower: 100,
})

describe('buildModes', () => {
  it('takes each tower floor and the campaign stages from the latest Profile rows', () => {
    const profile = [
      calibration,
      row({
        date: '2026-12-10',
        normalCampaign: '40-12',
        hardCampaign: '10-8',
        tribeTower: 700,
        elysionTower: 130,
        missilisTower: 100,
        tetraTower: 100,
        pilgrimTower: 100,
      }),
      // A later row with blanks keeps the earlier values.
      row({ date: '2026-12-11', elysionTower: 133 }),
    ]
    const m = build(profile, '2026-12-11')
    expect(m.campaign).toEqual({ normal: '40-12', hard: '10-8' })
    expect(m.tribe).toBe(700)
    expect(m.towers.find((t) => t.tower === 'Elysion')?.floor).toBe(133)
    expect(m.stale).toBeNull()
  })

  it('counts shards held from the calibration, as the Molds page does', () => {
    // Floors 101-130: 24 plain + 6 fives = 54 normal; floor 120 gives 5 Perfect.
    const profile = [calibration, row({ date: '2026-12-10', elysionTower: 130 })]
    const m = build(profile, '2026-12-10')
    expect(m.towers[0]).toMatchObject({ tower: 'Elysion', shards: { normal: 158, perfect: 15 } })
  })

  it('names the latest Profile day when it is older than today', () => {
    const m = build([calibration], '2026-12-11')
    expect(m.stale).toBe('2026-12-02')
  })

  it('has no floor and no shards for a tower with no Profile data', () => {
    const m = build([row({ date: '2026-12-02', tribeTower: 5 })], '2026-12-02')
    expect(m.towers[0]).toMatchObject({ tower: 'Elysion', floor: null, shards: null })
  })
})
