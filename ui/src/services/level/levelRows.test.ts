import { describe, expect, it } from 'vitest'

import { lastLevel, levelHistory, levelSteps, toRows } from './levelRows'

import { table } from '@/services/sheets/testTables'

// Header-first rows as a table.
const t = (rows: string[][]) => table(rows[0].join(' '), rows.slice(1))
const levels = (...v: string[]) => t([['synchroLevel'], ...v.map((l) => [l])])

describe('lastLevel', () => {
  it('reads the last level and its date, skipping trailing blanks', () => {
    const rows = t([
      ['synchroLevel', 'date'],
      ['200', '2026-11-01'],
      ['210', '46345'],
      ['', '2026-12-30'],
    ])
    expect(lastLevel(rows)).toEqual({ level: 210, date: '2026-11-19' })
    expect(lastLevel(levels('200', '205', '210', '', ' '))).toEqual({ level: 210, date: null })
  })

  it('refuses a last row that is not a number, since the next save lands below it', () => {
    expect(() => lastLevel(levels('210', '#REF!'))).toThrow("LevelLog row 3 isn't a level: #REF!")
  })

  it('is null for a header-only tab', () => {
    expect(lastLevel(levels())).toBeNull()
  })
})

describe('levelSteps', () => {
  it('lists every multiple of 5 above the last level up to the target', () => {
    expect(levelSteps(210, 225)).toEqual([215, 220, 225])
    expect(levelSteps(210, 215)).toEqual([215])
  })

  it('starts at the next multiple of 5 after an off-step last level', () => {
    expect(levelSteps(213, 225)).toEqual([215, 220, 225])
  })

  it('writes only the target when nothing is logged yet', () => {
    expect(levelSteps(null, 230)).toEqual([230])
  })

  it('refuses targets that are not above the last level or not multiples of 5', () => {
    expect(levelSteps(210, 210)).toEqual([])
    expect(levelSteps(210, 200)).toEqual([])
    expect(levelSteps(210, 222)).toEqual([])
    expect(levelSteps(210, 0)).toEqual([])
    expect(levelSteps(null, 0)).toEqual([])
    expect(levelSteps(null, 222)).toEqual([])
    expect(levelSteps(210, 217.5)).toEqual([])
  })

  it('refuses jumps over 20 levels without building them', () => {
    expect(levelSteps(780, 800)).toEqual([785, 790, 795, 800])
    expect(levelSteps(780, 805)).toEqual([])
    expect(levelSteps(210, 710)).toEqual([])
    expect(levelSteps(210, 225_000_000)).toEqual([])
  })
})

describe('toRows', () => {
  it('writes one row per step with the note on the last row only', () => {
    const rows = toRows([215, 220], '2026-11-19', ' hi ')
    expect(rows.map((r) => [r[0], r[1], r[3]])).toEqual([
      [215, '2026-11-19', ''],
      [220, '2026-11-19', "'hi"],
    ])
  })

  it('gives each row a guarded daysElapsed formula for its own sheet row', () => {
    const [[, , days]] = toRows([215], '2026-11-19', '')
    expect(typeof days === 'function' && days(231)).toBe('=IF(B232="","",B232-B231)')
  })

  it('leaves the note empty when none is given', () => {
    expect(toRows([215], '2026-11-19', '  ')[0][3]).toBe('')
  })
})

describe('levelHistory', () => {
  it('keeps the top level per date, oldest first, and skips the header and bad rows', () => {
    const rows = [
      ['synchroLevel', 'date'],
      ['775', '2026-11-08'],
      ['770', '2026-11-08'],
      ['760', '46297'],
      ['', '2026-11-09'],
      ['780', 'soon'],
    ]
    expect(levelHistory(t(rows))).toEqual([
      { date: '2026-10-02', level: 760 },
      { date: '2026-11-08', level: 775 },
    ])
  })
})
