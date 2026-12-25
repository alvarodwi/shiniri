import { describe, expect, it } from 'vitest'

import { isPlaced, readEquipCompare, toEquipRows } from './equipCompare'

import { EQUIP_COMPARE_TAB } from '@/config/sheets'
import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

const t = (rows: ReadCell[][]) => table(EQUIP_COMPARE_TAB.headers.join(' '), rows)

describe('toEquipRows', () => {
  it('reads numbers, treats blanks and errors as 0, drops empty triples', () => {
    expect(
      toEquipRows(
        t([
          ['Tetra', 'Attacker', 'Helmet', 1, 2, -1],
          ['Elysion', 'Defender', 'Boots', '', '#N/A', ''],
          ['Missilis', 'Supporter', 'Torso', '3', '', '3'],
        ]),
      ),
    ).toEqual([
      {
        manufacturer: 'Tetra',
        class: 'Attacker',
        slot: 'Helmet',
        haul: 1,
        equipped: 2,
        unused: -1,
      },
      {
        manufacturer: 'Missilis',
        class: 'Supporter',
        slot: 'Torso',
        haul: 3,
        equipped: 0,
        unused: 3,
      },
    ])
  })
})

describe('readEquipCompare', () => {
  it('reads the mock tab', async () => {
    expect(await readEquipCompare(createMockSheetsApi(MOCK_SHEETS))).toHaveLength(3)
  })

  it('refuses changed headers', async () => {
    const { spreadsheetId, tab } = EQUIP_COMPARE_TAB
    const api = createMockSheetsApi({ [spreadsheetId]: { [tab]: [['nope']] } })
    await expect(readEquipCompare(api)).rejects.toThrow(
      'Tab EquipCompare has no header "manufacturer".',
    )
  })
})

describe('isPlaced', () => {
  it('rejects a row with an unknown slot', () => {
    const [ok, bad] = toEquipRows(
      t([
        ['Tetra', 'Attacker', 'Helmet', 1, 1, 0],
        ['Tetra', 'Attacker', 'Hat', 1, 1, 0],
      ]),
    )
    expect([isPlaced(ok), isPlaced(bad)]).toEqual([true, false])
  })
})
