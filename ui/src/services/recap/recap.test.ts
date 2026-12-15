import { describe, expect, it } from 'vitest'

import { RECAP_READS, recap } from './recap'
import type { Recap } from './recap'

type Cells = Record<string, unknown>
const snap = (date: string, rest: Cells = {}): Cells => ({ date, ...rest })

// Rows in, the way the loader hands them over: one array per column.
function cols(profile: Cells[], anomaly: Cells[] = [], gear: Cells[] = []) {
  const by = (rows: Cells[], names: string[]) =>
    Object.fromEntries(names.map((n) => [n, rows.map((r) => r[n] ?? '')]))
  const names = RECAP_READS[0].columns // the loader always supplies every column asked for
  return {
    Profile: by(profile, names),
    Anomaly: by(anomaly, ['date', 'modules']),
    Gear: by(gear, ['date', 'source']),
  }
}
const run = (...args: Parameters<typeof cols>) => recap(cols(...args)) as NonNullable<Recap>
const rows = (r: NonNullable<Recap>, col: 'Week' | 'Month', section: string) =>
  r.columns.find((c) => c.title === col)!.sections.find((s) => s.title === section)!.rows
const col = (r: NonNullable<Recap>, title: string) => r.columns.find((c) => c.title === title)!

describe('recap', () => {
  it('needs two snapshots', () => {
    expect(recap(cols([]))).toBeNull()
    expect(recap(cols([snap('2026-12-01'), snap('2026-12-01 20:00:00')]))).toBeNull()
  })

  it('anchors on the latest snapshot, not today, and uses the nearest earlier baseline', () => {
    const r = run([
      snap('2026-11-01', { level: 400 }),
      snap('2026-11-02', { level: 401 }), // 8 days before the latest: week baseline
      snap('2026-11-10', { level: 410 }),
    ])
    expect(r.asOf).toBe('2026-11-10')
    expect(col(r, 'Week').span).toBe('2 to 10 Nov 2026')
    expect(rows(r, 'Week', 'Account')).toEqual([
      { label: 'Account level', value: '410', change: '+9' },
    ])
  })

  it('spans a column from the first snapshot when none is old enough', () => {
    const r = run([snap('2026-11-19', { level: 400 }), snap('2026-12-08', { level: 410 })])
    expect(col(r, 'Month').span).toBe('19 Nov 2026 to 8 Dec 2026')
    expect(rows(r, 'Month', 'Account')[0].change).toBe('+10')
  })

  it('shares the anchor but not the baseline between Week and Month', () => {
    const r = run([
      snap('2026-11-01', { level: 400 }),
      snap('2026-11-30', { level: 410 }),
      snap('2026-12-08', { level: 415 }),
    ])
    expect(rows(r, 'Week', 'Account')[0].change).toBe('+5')
    expect(rows(r, 'Month', 'Account')[0].change).toBe('+15')
  })

  it('reports campaign from-to, tower floors, recycle, outpost; hides unchanged and blank', () => {
    const r = run([
      snap('2026-12-01', {
        easyCampaign: '50-36',
        normalCampaign: '40-10',
        tribeTower: 100,
        recyclePersonal: 30,
        recycleTetra: 20,
        outpostLevel: 747,
        synchroLevel: '',
      }),
      snap('2026-12-08', {
        easyCampaign: '50-36',
        normalCampaign: '40-12',
        tribeTower: 103,
        recyclePersonal: 31,
        recycleTetra: 20,
        outpostLevel: 748,
        synchroLevel: 810,
      }),
    ])
    expect(rows(r, 'Week', 'Stages')).toEqual([
      { label: 'Normal campaign', value: null, change: '40-10 → 40-12' },
      { label: 'Tribe tower', value: '103', change: '+3', unit: 'floors' },
    ])
    expect(rows(r, 'Week', 'Recycle room and outpost').map((x) => x.label)).toEqual([
      'Recycle Personal',
      'Outpost level',
    ])
    expect(rows(r, 'Week', 'Account')).toEqual([]) // blank baseline cell is not 0
  })

  it('heads each column with floors across all five towers and synchro levels gained', () => {
    const r = run([
      snap('2026-12-01', { tribeTower: 100, tetraTower: 50, pilgrimTower: '', synchroLevel: 800 }),
      snap('2026-12-08', { tribeTower: 103, tetraTower: 59, pilgrimTower: 40, synchroLevel: 809 }),
    ])
    expect(col(r, 'Week').floors).toBe(12) // the blank Pilgrim baseline adds nothing
    expect(col(r, 'Week').synchro).toBe(9)
  })

  it('shows resources as balance with net change, negative included', () => {
    const r = run([
      snap('2026-12-01', { credits: 5000, coreDust: 900 }),
      snap('2026-12-08', { credits: 4000, coreDust: 1200 }),
    ])
    expect(rows(r, 'Week', 'Resources')).toEqual([
      { label: 'Credits', value: '4,000', change: '\u22121,000', unit: 'net' },
      { label: 'Core dust', value: '1,200', change: '+300', unit: 'net' },
    ])
  })

  it('sums modules and counts gear by source inside (baseline, latest], mixed date formats', () => {
    const r = run(
      [snap('2026-12-01'), snap('2026-12-08')],
      [
        { date: '2026-12-01', modules: 5 }, // baseline day: out
        { date: '2026-12-02', modules: 2 },
        { date: '2026-12-08 18:00:00', modules: 3 }, // latest day: in
        { date: '2026-12-09', modules: 9 }, // after latest: out
      ],
      [
        { date: '2026-12-01', source: 'Manufacturer Arms' },
        { date: '2026-12-03', source: 'Manufacturer Arms' },
        { date: '2026-12-03 23:30:00', source: 'Anomaly Interception' }, // 23:30 WIB is the 3rd's game day
        { date: '2026-12-04', source: 'Anomaly Interception' },
      ],
    )
    expect(rows(r, 'Week', 'Gear and modules')).toEqual([
      { label: 'Modules', value: null, change: '+5' },
      { label: 'Manufacturer Arms', value: null, change: '+1' },
      { label: 'Anomaly Interception', value: null, change: '+2' },
    ])
  })
})
