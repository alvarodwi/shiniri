import { describe, expect, it } from 'vitest'

import {
  attrIcon,
  attrLabel,
  attrOptions,
  facetCounts,
  filterNikkes,
  nikkeIcon,
  noFilters,
  readNikkes,
  toNikkes,
} from './nikkeDatabase'
import type { Nikke } from './nikkeDatabase'

import { NIKKE_DATABASE_TAB } from '@/config/sheets'
import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

const id = NIKKE_DATABASE_TAB.spreadsheetId
const tab = NIKKE_DATABASE_TAB.tab
const headers = [...NIKKE_DATABASE_TAB.headers]
// Rows in header order as a table.
const t = (rows: ReadCell[][]) => table(headers.join(' '), rows)

describe('toNikkes', () => {
  it('maps every column in header order', () => {
    const rows = [
      ['5001', 'Rapi', 'SSR', 'ELYSION', 'Attacker', 'Step3', 'Fire', 'AR', '10', '45000', 'TRUE'],
    ]
    expect(toNikkes(t(rows))).toEqual([
      {
        nameCode: '5001',
        name: 'Rapi',
        rarity: 'SSR',
        manufacturer: 'ELYSION',
        class: 'Attacker',
        burst: 'Step3',
        element: 'Fire',
        weapon: 'AR',
        resourceId: '10',
        releaseDate: '2023-03-15',
        limited: true,
        overspec: false,
      },
    ])
  })

  it('keeps a blank releaseDate blank, also when trailing cells are missing', () => {
    const [full, short] = toNikkes(
      t([
        ['5003', 'Asuka', 'SSR', 'ABNORMAL', 'Attacker', 'Step3', 'Fire', 'AR', '312', ''],
        ['5002', 'Anis', 'SSR'],
      ]),
    )
    expect(full.releaseDate).toBe('')
    expect(short.weapon).toBe('')
    expect(short.releaseDate).toBe('')
  })

  it('reads only TRUE as limited', () => {
    const rows = ['TRUE', 'true', 'FALSE', 'false', '', 'yes'].map((limited) => [
      ...['5001', 'Rapi', '', '', '', '', '', '', '', ''],
      limited,
    ])
    expect(toNikkes(t([...rows, ['5002', 'Anis']])).map((n) => n.limited)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('reads only TRUE as overspec', () => {
    const rows = ['TRUE', 'true', 'FALSE', 'false', '', 'yes'].map((overspec) => [
      ...['5001', 'Rapi', '', '', '', '', '', '', '', '', ''],
      overspec,
    ])
    expect(toNikkes(t([...rows, ['5002', 'Anis']])).map((n) => n.overspec)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('trims cells and skips rows with a blank nameCode or name', () => {
    const rows = [['', 'X', 'SSR'], ['5003', '  ', 'SSR'], [], [' 5004 ', ' Neon ']]
    expect(toNikkes(t(rows))).toMatchObject([{ nameCode: '5004', name: 'Neon' }])
    expect(toNikkes(t(rows))).toHaveLength(1)
  })
})

describe('readNikkes', () => {
  it('reads the mock NikkeDatabase', async () => {
    const nikkes = await readNikkes(createMockSheetsApi(MOCK_SHEETS))
    expect(nikkes).toHaveLength(5)
    expect(nikkes[0].name).toBe('Rapi')
  })

  it('rejects a renamed header', async () => {
    const renamed = headers.map((h) => (h === 'nikke' ? 'Nikke' : h))
    const api = createMockSheetsApi({ [id]: { [tab]: [renamed, ['5001', 'Rapi']] } })
    await expect(readNikkes(api)).rejects.toThrow('Tab NikkeDatabase has no header "nikke".')
  })

  it('returns [] for a header-only tab', async () => {
    const api = createMockSheetsApi({ [id]: { [tab]: [headers] } })
    expect(await readNikkes(api)).toEqual([])
  })
})

describe('nikkeIcon', () => {
  it('zero-pads the resourceId to 3 digits and leaves longer ones alone', () => {
    expect(nikkeIcon('10')).toBe('/img/nikke/si/c010.webp')
    expect(nikkeIcon('1234')).toBe('/img/nikke/si/c1234.webp')
  })

  it('gives null for a blank or non-numeric resourceId', () => {
    expect(nikkeIcon('')).toBeNull()
    expect(nikkeIcon(' ')).toBeNull()
    expect(nikkeIcon('abc')).toBeNull()
  })
})

describe('filterNikkes', () => {
  const nikke = (name: string, manufacturer = '', element = '', burst = ''): Nikke => ({
    ...toNikkes(t([['1', name]]))[0],
    manufacturer,
    element,
    burst,
  })
  const list = [
    nikke('Biscuit', 'TETRA', 'Fire', 'Step1'),
    nikke('Soline: Frost Ticket', 'PILGRIM', 'Water', 'Step3'),
    nikke('Frima', 'ELYSION', 'Fire', 'AllStep'),
  ]
  const names = (q: string, f = {}) =>
    filterNikkes(list, q, { ...noFilters(), ...f }).map((n) => n.name)

  it('lists everyone for a blank query, in sheet order', () => {
    expect(names('  ')).toEqual(['Biscuit', 'Soline: Frost Ticket', 'Frima'])
  })

  it('matches mid-string, ignoring case and surrounding spaces', () => {
    expect(names('  FROST ')).toEqual(['Soline: Frost Ticket'])
  })

  it('ORs values of one attribute, ANDs attributes, ignoring case', () => {
    expect(names('', { element: ['fire'] })).toEqual(['Biscuit', 'Frima'])
    expect(names('', { element: ['Fire', 'Water'] })).toHaveLength(3)
    expect(names('', { element: ['Fire'], manufacturer: ['tetra'] })).toEqual(['Biscuit'])
  })
})

describe('attribute helpers', () => {
  const nikke = (weapon: string) => ({ ...toNikkes(t([['1', 'x']]))[0], weapon })

  it('always offers the known values in game order, then others from the data', () => {
    expect(attrOptions([nikke('SMG'), nikke('Odd'), nikke('odd')], 'weapon')).toEqual([
      'ar',
      'smg',
      'sg',
      'sr',
      'rl',
      'mg',
      'odd',
    ])
    expect(attrOptions([], 'burst')).toEqual(['step1', 'step2', 'step3', 'allstep'])
  })

  it('labels burst as I, II, III or All, and others short', () => {
    expect(['step1', 'step2', 'step3', 'allstep'].map((v) => attrLabel('burst', v))).toEqual([
      'I',
      'II',
      'III',
      'All',
    ])
    expect(['ar', 'fire'].map((v) => attrLabel('weapon', v))).toEqual(['AR', 'Fire'])
  })

  it('maps a value to its icon file', () => {
    expect(attrIcon('element', 'Electronic')).toMatch(/icn_ele_electric\.webp$/)
    expect(attrIcon('manufacturer', 'ELYSION')).toMatch(/icn_corp_elysion\.webp$/)
    expect(attrIcon('burst', 'Step2')).toMatch(/icn_burst2\.webp$/)
    expect(attrIcon('burst', 'AllStep')).toMatch(/icn_burstp\.webp$/)
  })
})

describe('facetCounts', () => {
  const n = (name: string, element: string, weapon: string): Nikke => ({
    ...toNikkes(t([['1', name]]))[0],
    element,
    weapon,
  })
  const list = [n('A', 'Fire', 'AR'), n('B', 'Fire', 'SG'), n('C', 'Water', 'AR')]

  it('counts a chip against the other attributes, not its own', () => {
    const c = facetCounts(list, '', { ...noFilters(), element: ['fire'], weapon: ['ar'] })
    expect(c.element.get('fire')).toBe(1) // fire + AR
    expect(c.element.get('water')).toBe(1) // water would add C, whatever element is picked
    expect(c.weapon.get('sg')).toBe(1) // SG among fire
    expect(c.weapon.get('mg')).toBeUndefined()
  })

  it('follows the name search', () => {
    expect(facetCounts(list, 'c', noFilters()).element.get('fire')).toBeUndefined()
  })
})

describe('database page filters', () => {
  const nikke = (name: string, over: Partial<Nikke>): Nikke => ({
    ...toNikkes(t([['1', name]]))[0],
    ...over,
  })
  const list = [
    nikke('A', { rarity: 'SSR', limited: true }),
    nikke('B', { rarity: 'SR', overspec: true }),
    nikke('C', { rarity: 'SSR', limited: true, overspec: true }),
  ]
  const names = (f: object) => filterNikkes(list, '', { ...noFilters(), ...f }).map((n) => n.name)

  it('filters by rarity, case-insensitively', () => {
    expect(names({ rarity: ['ssr'] })).toEqual(['A', 'C'])
  })
  it('limited and overspec each narrow, and together AND', () => {
    expect(names({ limited: true })).toEqual(['A', 'C'])
    expect(names({ overspec: true })).toEqual(['B', 'C'])
    expect(names({ limited: true, overspec: true })).toEqual(['C'])
  })
  it('counts rarity chips against the toggles', () => {
    expect(facetCounts(list, '', { ...noFilters(), overspec: true }).rarity.get('ssr')).toBe(1)
  })
  it('leaves the picker filters alone when the new ones are off', () => {
    expect(names({})).toEqual(['A', 'B', 'C'])
  })
})
