import { describe, expect, it } from 'vitest'

import {
  anomalyGearRow,
  applyToRun,
  dayTotal,
  rowNumbersForDate,
  isRunComplete,
  lastRunDefaults,
  newRun,
  toRow,
} from './anomalyRows'

import type { AnomalyRun } from '@/types/anomaly'

const kraken: AnomalyRun = {
  boss: 'Kraken',
  stage: 9,
  dropped: true,
  modules: 2,
  gear: null,
  note: '',
}
const ultraFail: AnomalyRun = {
  boss: 'Ultra',
  stage: 7,
  dropped: false,
  modules: 0,
  gear: { classType: 'Attacker', manufacturer: 'Tetra' },
  note: '',
}
const indi: AnomalyRun = {
  boss: 'Indivilia',
  stage: 9,
  dropped: false,
  modules: 1,
  gear: { classType: 'Supporter', manufacturer: 'Pilgrim' },
  note: '',
}

describe('dayTotal', () => {
  const torso = { classType: 'Supporter', manufacturer: 'Pilgrim', slot: 'Torso' }
  const rows = [kraken, indi, ultraFail, indi].map((r) => toRow('d', r))

  it('sums modules, stacks identical gear and skips runs that dropped none', () => {
    expect(dayTotal(rows)).toEqual({ modules: 4, gear: [{ ...torso, count: 2 }] })
  })

  it('gives the same total for rows read back as text', () => {
    expect(dayTotal(rows.map((r) => r.map(String)))).toEqual(dayTotal(rows))
  })

  it('leaves out gear still to be picked', () => {
    expect(dayTotal([toRow('d', { ...indi, gear: null })])).toEqual({ modules: 1, gear: [] })
  })
})

describe('toRow', () => {
  it('maps a kraken run to columns A-I', () => {
    expect(toRow('2026-11-17', kraken)).toEqual([
      '2026-11-17',
      'Kraken',
      9,
      true,
      2,
      '',
      '',
      'Modules',
      '',
    ])
  })

  it('trims the note into column I as plain text', () => {
    expect(toRow('d', { ...kraken, note: '  double drop day  ' })[8]).toBe("'double drop day")
    expect(toRow('d', { ...kraken, note: '=SUM(A:A)' })[8]).toBe("'=SUM(A:A)")
    expect(toRow('d', { ...kraken, note: '   ' })[8]).toBe('')
  })

  it('drops stale gear on a failed run', () => {
    expect(toRow('2026-11-17', ultraFail)).toEqual([
      '2026-11-17',
      'Ultra',
      7,
      false,
      0,
      '',
      '',
      'Helmet',
      '',
    ])
  })

  it('forces dropped at stage 9 and writes gear', () => {
    expect(toRow('2026-11-17', indi)).toEqual([
      '2026-11-17',
      'Indivilia',
      9,
      true,
      1,
      'Supporter',
      'Pilgrim',
      'Torso',
      '',
    ])
  })

  it('never writes gear for kraken', () => {
    const row = toRow('d', { ...kraken, gear: { classType: 'Defender', manufacturer: 'Elysion' } })
    expect(row[5]).toBe('')
    expect(row[6]).toBe('')
  })
})

describe('isRunComplete', () => {
  it('needs gear when the box dropped', () => {
    expect(isRunComplete({ ...indi, gear: null })).toBe(false)
    expect(isRunComplete({ ...ultraFail, gear: null })).toBe(true)
  })
})

describe('lastRunDefaults', () => {
  it('reads boss and stage from the last row', () => {
    expect(
      lastRunDefaults(['2026-11-16', 'Mirror Container', '8', 'TRUE', '1', '', '', 'Gloves']),
    ).toEqual({ boss: 'Mirror Container', stage: 8 })
  })

  it('falls back to kraken 9', () => {
    expect(lastRunDefaults(undefined)).toEqual({ boss: 'Kraken', stage: 9 })
    expect(lastRunDefaults(['x', 'Unknown', 'abc'])).toEqual({ boss: 'Kraken', stage: 9 })
    expect(lastRunDefaults(['x', 'Ultra', '12'])).toEqual({ boss: 'Kraken', stage: 9 })
  })
})

describe('applyToRun', () => {
  it('carries a change forward to untouched later runs only', () => {
    const runs = Array.from({ length: 5 }, () => newRun({ boss: 'Kraken', stage: 9 }))
    const out = applyToRun(runs, [false, true, false, false, false], 0, { boss: 'Ultra' })
    expect(out.map((r) => r.boss)).toEqual(['Ultra', 'Kraken', 'Ultra', 'Ultra', 'Ultra'])
    expect(runs[0].boss).toBe('Kraken')
  })

  it('does not touch earlier runs', () => {
    const runs = Array.from({ length: 3 }, () => newRun({ boss: 'Kraken', stage: 9 }))
    const out = applyToRun(runs, [false, false, false], 1, { stage: 6 })
    expect(out.map((r) => r.stage)).toEqual([9, 6, 6])
  })
})

describe('rowNumbersForDate', () => {
  it('finds matching dates anywhere in column A', () => {
    expect(
      rowNumbersForDate(['date', '2026-11-17', '', '2026-11-17', '2026-11-16'], '2026-11-17'),
    ).toEqual([2, 4])
  })

  it('matches date serials from unformatted reads', () => {
    expect(rowNumbersForDate(['date', '46343', '46342', '2026-11-17'], '2026-11-17')).toEqual([
      2, 4,
    ])
  })
})

describe('newRun', () => {
  it('starts with 0 modules and nothing else but boss and stage', () => {
    expect(newRun({ boss: 'Harvester', stage: 4 })).toEqual({
      boss: 'Harvester',
      stage: 4,
      dropped: true,
      modules: 0,
      gear: null,
      note: '',
    })
  })
})

describe('anomalyGearRow', () => {
  const ultra = {
    ...newRun({ boss: 'Ultra', stage: 7 }),
    gear: { classType: 'Attacker', manufacturer: 'Tetra' },
  } as AnomalyRun

  it('maps a gear drop to a Gear row with the drop type as slot', () => {
    expect(anomalyGearRow('2026-11-19', ultra)).toEqual([
      '2026-11-19',
      'Anomaly Interception',
      'Attacker',
      'Tetra',
      'Helmet',
    ])
  })

  it('is null for Kraken and for runs that dropped nothing', () => {
    expect(anomalyGearRow('2026-11-19', { ...ultra, boss: 'Kraken' })).toBe(null)
    expect(anomalyGearRow('2026-11-19', { ...ultra, dropped: false })).toBe(null)
  })
})
