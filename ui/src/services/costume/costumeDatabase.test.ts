import { describe, expect, it } from 'vitest'

import {
  parseSkin,
  skinArt,
  skinsByRid,
  byReleaseMonth,
  costumeImage,
  newestReleaseFirst,
  ownedNewestFirst,
  readCostumes,
  searchOwned,
  toCostumes,
} from './costumeDatabase'
import type { Costume } from './costumeDatabase'

import { COSTUME_DATABASE_TAB } from '@/config/sheets'
import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

const id = COSTUME_DATABASE_TAB.spreadsheetId
const tab = COSTUME_DATABASE_TAB.tab
const headers = [...COSTUME_DATABASE_TAB.headers]
// Rows in header order, priceUsd last, as a table.
const t = (rows: ReadCell[][]) => table([...headers, 'priceUsd'].join(' '), rows)

const row = (cid: string, nikke: string, name: string, owned: ReadCell = true) =>
  [cid, nikke, name, 'Unique', 'Costume Gacha', 'character/mi/mi_c019_01_s.webp', owned] as string[]

describe('toCostumes', () => {
  it('maps every column in header order', () => {
    expect(
      toCostumes(
        t([
          [
            '130007',
            'Marian: Queen',
            'Last Affection',
            'Unique',
            'Costume Gacha',
            'character/mi/mi_c019_01_s.webp',
            'TRUE',
          ],
        ]),
      ),
    ).toEqual([
      {
        costumeId: '130007',
        nikke: 'Marian: Queen',
        costumeName: 'Last Affection',
        grade: 'Unique',
        source: 'Costume Gacha',
        image: 'character/mi/mi_c019_01_s.webp',
        owned: true,
        releaseDate: '',
        priceUsd: null,
      },
    ])
  })

  it('owned is true for true, "TRUE" and "true"; false for "FALSE", blank and a missing cell', () => {
    const rows = [
      row('1', 'A', 'a', true),
      row('2', 'B', 'b', 'TRUE'),
      row('3', 'C', 'c', ' true '),
      row('4', 'D', 'd', 'FALSE'),
      row('5', 'E', 'e', ''),
      row('6', 'F', 'f').slice(0, 6),
    ]
    expect(toCostumes(t(rows)).map((c) => c.owned)).toEqual([true, true, true, false, false, false])
  })

  it('skips rows with a blank costumeId or nikke, but keeps one with a blank costumeName', () => {
    const rows = [row('', 'A', 'a'), row('2', ' ', 'b'), row('3', 'C', ''), [], row('5', 'E', 'e')]
    expect(toCostumes(t(rows)).map((c) => c.costumeId)).toEqual(['3', '5'])
  })

  it('reads releaseDate from column H, typed or as a date serial', () => {
    const dated = (v: ReadCell) => [...row('1', 'A', 'a'), v] as string[]
    expect(toCostumes(t([dated(45000), dated('2024-02-01')])).map((c) => c.releaseDate)).toEqual([
      '2023-03-15',
      '2024-02-01',
    ])
    expect(toCostumes(t([row('1', 'A', 'a')]))[0].releaseDate).toBe('')
    // A word is no date.
    expect(toCostumes(t([dated('TBA')]))[0].releaseDate).toBe('')
  })
})

const make = (cid: string, nikke: string, name: string, owned: boolean): Costume => ({
  costumeId: cid,
  nikke,
  costumeName: name,
  grade: '',
  source: '',
  image: '',
  owned,
  releaseDate: '',
  priceUsd: null,
})
const sample = [
  make('1', 'Marian', 'Last Affection', true),
  make('2', 'Rapi', 'Red Hood', false),
  make('3', 'Anis', 'Sparkling Summer', true),
  make('4', 'Neon', 'Blue Ocean', true),
]

describe('ownedNewestFirst', () => {
  it('reverses and drops unowned', () => {
    expect(ownedNewestFirst(sample).map((c) => c.costumeId)).toEqual(['4', '3', '1'])
  })
})

describe('searchOwned', () => {
  it('matches nikke or costume name and keeps newest first', () => {
    expect(searchOwned(sample, 'a').map((c) => c.costumeId)).toEqual(['4', '3', '1'])
    expect(searchOwned(sample, 'SPARK').map((c) => c.costumeId)).toEqual(['3'])
    expect(searchOwned(sample, 'neon').map((c) => c.costumeId)).toEqual(['4'])
    expect(searchOwned(sample, 'rapi')).toEqual([])
  })
  it('a blank query matches every owned costume', () => {
    expect(searchOwned(sample, '  ')).toHaveLength(3)
  })
})

describe('costumeImage', () => {
  it('maps the path and returns null for a path outside character/mi', () => {
    expect(costumeImage('character/mi/mi_c019_01_s.webp')).toBe(
      `${import.meta.env.BASE_URL}img/nikke/mi/mi_c019_01_s.webp`,
    )
    expect(costumeImage('character/si/si_c019_00_s.webp')).toBeNull()
    expect(costumeImage('character/mi/x.png')).toBeNull()
    expect(costumeImage('')).toBeNull()
  })
})

describe('priceUsd', () => {
  it('reads the named column; Free is 0, blank, text and negative are null', () => {
    const r = (v: ReadCell) => [...row('1', 'A', 'a'), '', v] as string[]
    expect(
      toCostumes(t([r(4.99), r('Free'), r(0), r(''), r('?'), r(-1)])).map((c) => c.priceUsd),
    ).toEqual([4.99, 0, 0, null, null, null])
  })
  it('reads as null when the sheet has no priceUsd header', async () => {
    const api = createMockSheetsApi({ [id]: { [tab]: [headers, row('1', 'A', 'a')] } })
    expect((await readCostumes(api))[0].priceUsd).toBeNull()
  })
})

describe('readCostumes', () => {
  it('reads the mock CostumeDatabase', async () => {
    const costumes = await readCostumes(createMockSheetsApi(MOCK_SHEETS))
    expect(costumes.length).toBeGreaterThanOrEqual(3)
    expect(costumes[0].nikke).toBe('Marian: Queen')
    expect(costumes.some((c) => c.owned) && costumes.some((c) => !c.owned)).toBe(true)
  })

  it('rejects a renamed header', async () => {
    const renamed = headers.map((h) => (h === 'nikke' ? 'Nikke' : h))
    const api = createMockSheetsApi({ [id]: { [tab]: [renamed, row('1', 'A', 'a')] } })
    await expect(readCostumes(api)).rejects.toThrow('Tab CostumeDatabase has no header "nikke".')
  })
})

describe('newestReleaseFirst and byReleaseMonth', () => {
  it('sorts newest release first, groups by month, and puts undated last', () => {
    const dated = (cid: string, releaseDate: string) => ({
      ...make(cid, 'A', 'a', true),
      releaseDate,
    })
    const groups = byReleaseMonth(
      newestReleaseFirst([
        dated('1', '2026-11-05'),
        dated('2', ''),
        dated('3', '2026-10-30'),
        dated('4', '2026-11-20'),
        dated('5', ''),
        dated('6', '2026-11-05'),
      ]),
    )
    expect(groups.map((g) => [g.month, g.costumes.map((c) => c.costumeId)])).toEqual([
      ['2026-11', ['4', '1', '6']],
      ['2026-10', ['3']],
      ['', ['2', '5']],
    ])
    expect(byReleaseMonth([])).toEqual([])
  })
})

describe('skins', () => {
  const c = (image: string): Costume => ({ ...toCostumes(t([['1', 'N']]))[0], image })
  it('parses rid and skin from the image path', () => {
    expect(parseSkin('character/mi/mi_c010_02_s.webp')).toEqual({ rid: 10, skin: 2 })
    expect(parseSkin('character/mi/oops.webp')).toBeNull()
  })
  it('groups by rid, skin ascending, dropping unparseable paths and the base skin', () => {
    const a = c('character/mi/mi_c010_02_s.webp')
    const b = c('character/mi/mi_c010_01_s.webp')
    const map = skinsByRid([a, b, c('nope'), c('character/mi/mi_c010_00_s.webp')])
    expect(map.get(10)).toEqual([
      { skin: 1, costume: b },
      { skin: 2, costume: a },
    ])
    expect(map.size).toBe(1)
  })
  it('swaps the path for the thumbnail and the full art', () => {
    expect(skinArt('mi', 10, 1)).toMatch(/img\/nikke\/mi\/mi_c010_01_s\.webp$/)
    expect(skinArt('full', 10, 1)).toMatch(/img\/nikke\/full\/c010_01\.webp$/)
  })
})
