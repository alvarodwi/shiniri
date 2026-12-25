import { describe, expect, it } from 'vitest'

import { GACHA_RECAP_READS, gachaRecap, matchCostume, nikkeOfPackage } from './gachaRecap'

import type { Costume } from '@/services/costume/costumeDatabase'
import type { ReadCell } from '@/types/sheet'

type Cells = Record<string, ReadCell>
const by = (rows: Cells[], names: string[]) =>
  Object.fromEntries(names.map((n) => [n, rows.map((r) => r[n] ?? '')]))
const tabs = (data: Record<string, Cells[]>) =>
  Object.fromEntries(
    GACHA_RECAP_READS.map(({ tab, columns }) => [tab.tab, by(data[tab.tab] ?? [], columns)]),
  )
const costume = (o: Partial<Costume>): Costume => ({
  costumeId: '1',
  nikke: 'Anis',
  costumeName: 'Sparkling Summer',
  grade: 'Unique',
  source: '',
  image: '',
  owned: true,
  releaseDate: '2026-01-01',
  priceUsd: null,
  ...o,
})

const profile = [
  { date: '2026-12-01', paidGems: 100, freeGems: 50, goldMileage: 10 },
  { date: '2026-12-08', paidGems: 100, freeGems: 80, goldMileage: 10 },
]
const run = (data: Record<string, Cells[]>, costumes: Costume[] | null = null) =>
  gachaRecap(tabs({ Profile: profile, ...data }), costumes)!
const rows = (r: NonNullable<ReturnType<typeof gachaRecap>>, section: string) =>
  r.columns[0].sections.find((s) => s.title === section)!.rows

describe('gachaRecap', () => {
  it('needs two snapshots', () => {
    expect(gachaRecap(tabs({ Profile: [profile[0]] }), null)).toBeNull()
  })

  it('pairs each balance with its spending, advanced vouchers from Event, plain from Ordinary', () => {
    const r = run({
      Event: [{ date: '2026-12-05', gems: 3000, tickets: 2, pulls: 12, totalSsr: 1 }],
      Ordinary: [
        { date: '2026-12-06', tickets: 5, pulls: 5, totalSsr: 0 },
        { date: '2026-12-01', gems: 9999, totalSsr: 5 }, // baseline day: outside
      ],
    })
    expect(rows(r, 'Gems and vouchers')).toEqual([
      { label: 'Gems', value: '180', change: '+30' },
      { label: 'Gems spent', value: null, change: '−3,000' },
      { label: 'Recruit vouchers spent', value: null, change: '−5' }, // blank balance: no row
      { label: 'Advanced recruit vouchers spent', value: null, change: '−2' },
    ])
    expect(rows(r, 'Mileage')).toEqual([])
    expect(rows(r, 'Pulls')).toEqual([
      { label: 'SSR from Event, 12 pulls', value: null, change: '1' },
      { label: 'SSR from Ordinary, 5 pulls', value: null, change: '0' },
    ])
    expect(r.columns[0].pulls).toBe(17)
  })

  it('shows mileage spent on exchanges, and copies per source in Pulls', () => {
    const r = run({
      Exchange: [
        { date: '2026-12-03', source: 'Gold Mileage' },
        { date: '2026-12-04', source: 'Gold Mileage' },
        { date: '2026-12-04', source: 'Union Chip' },
      ],
      Extra: [{ date: '2026-12-04', source: 'Welfare Unit' }],
    })
    // goldMileage is 10 at both ends: the balance still shows, beside what was spent.
    expect(rows(r, 'Mileage')).toEqual([
      { label: 'Gold mileage', value: '10', change: '0' },
      { label: 'Gold mileage spent', value: null, change: '−400' },
    ])
    expect(rows(r, 'Pulls')).toEqual([
      { label: 'Copies from Gold Mileage', value: null, change: '2' },
      { label: 'Copies from Union Chip', value: null, change: '1' },
      { label: 'Copies from Welfare Unit', value: null, change: '1' },
    ])
  })

  it('totals purchases by plain date, a costume gacha gaining its costume at once', () => {
    const r = run({
      Spending: [
        {
          date: '2026-12-02',
          packageName: 'Anis Costume Gacha',
          type: 'Costume Gacha',
          priceIdr: 15000,
          priceUsd: 1,
        },
        {
          date: '2026-12-02',
          packageName: 'Anis Event Pass (December)',
          type: 'Event Pass',
          priceIdr: 80000,
          priceUsd: 5,
        },
        { date: '2026-12-01', packageName: 'Old', type: 'Music Pack', priceIdr: 1, priceUsd: 1 },
      ],
    })
    expect(rows(r, 'Spending').map((x) => x.label)).toEqual([
      'Total, 2 purchases',
      'Costume Gacha',
      'Event Pass',
      'Anis Costume Gacha',
      'Anis Event Pass (December)',
    ])
  })

  it('skips the type breakdown when there is one type', () => {
    const r = run({
      Spending: [
        {
          date: '2026-12-02',
          packageName: 'Monthly',
          type: 'Monthly Pass',
          priceIdr: 79000,
          priceUsd: 4.99,
        },
      ],
    })
    expect(rows(r, 'Spending').map((x) => x.label)).toEqual(['Total, 1 purchase'])
  })

  it('shows a costume gacha costume in the strip', () => {
    const r = run(
      {
        Spending: [
          {
            date: '2026-12-03',
            packageName: 'Anis Costume Gacha',
            type: 'Costume Gacha',
            priceIdr: 1,
            priceUsd: 1,
          },
        ],
      },
      [costume({})],
    )
    expect(r.columns[0].costumes.map((c) => c.costume?.costumeName)).toEqual(['Sparkling Summer'])
  })

  it('counts molds opened by type in the span only', () => {
    const r = run({
      Mold: [
        { date: '2026-12-03', moldType: 'Pilgrim Perfect Mold', pulls: 2, totalSsr: 1 },
        { date: '2026-12-01', moldType: 'Pilgrim Perfect Mold', pulls: 9, totalSsr: 0 },
      ],
    })
    expect(rows(r, 'Molds opened')).toEqual([
      { label: 'Pilgrim Perfect Molds opened', value: null, change: '2' },
    ])
    expect(rows(r, 'Pulls')).toEqual([
      { label: 'SSR from molds, 2 opened', value: null, change: '1' },
    ])
    expect(r.columns[0].pulls).toBe(0) // molds are not recruit pulls
  })

  it('shows the shards spent on Perfect and tower opens, none on a normal HQ open', () => {
    const r = run({
      Mold: [
        { date: '2026-12-03', moldType: 'HQ Perfect Mold', pulls: 3, totalSsr: 3 },
        { date: '2026-12-04', moldType: 'Elysion Mold', pulls: 2, totalSsr: 1 },
        { date: '2026-12-05', moldType: 'HQ Mold', pulls: 4, totalSsr: 1 },
      ],
    })
    const spent = rows(r, 'Shards').filter((x) => x.label.endsWith('spent'))
    expect(spent).toEqual([
      { label: 'HQ shards spent', value: null, change: '−150' },
      { label: 'Elysion shards spent', value: null, change: '−100' },
    ])
  })

  it('lists Nikke obtained, new first', () => {
    const r = run({
      AllPulls: [
        { date: '2026-12-03', nikke: 'Rapi', copy: 4 },
        { date: '2026-12-04', nikke: 'Rapi', copy: 5 },
        { date: '2026-12-05', nikke: 'Noah', copy: 1 },
      ],
    })
    expect(r.columns[0].nikkes).toEqual([
      { name: 'Noah', copies: 1, isNew: true },
      { name: 'Rapi', copies: 2, isNew: false },
    ])
  })
})

describe('costume matching', () => {
  it('strips the type suffix from the package name', () => {
    expect(nikkeOfPackage('Marian: Queen Costume Gacha')).toBe('Marian: Queen')
    expect(nikkeOfPackage('Anis Event Pass (March)')).toBe('Anis')
    expect(nikkeOfPackage('Rapi Costume')).toBe('Rapi')
  })

  it('takes the nearest release on or before the purchase, owned only, else no guess', () => {
    const list = [
      costume({ costumeId: '1', releaseDate: '2026-01-01' }),
      costume({ costumeId: '2', releaseDate: '2026-06-01' }),
      costume({ costumeId: '3', releaseDate: '2026-06-01', owned: false }),
      costume({ costumeId: '4', releaseDate: '2026-12-30' }),
    ]
    expect(matchCostume(list, 'Anis', '2026-07-01', null)?.costumeId).toBe('2')
    expect(matchCostume(list, 'Anis', '2025-01-01', null)).toBeNull()
    expect(matchCostume(list, 'Noah', '2026-07-01', null)).toBeNull()
    expect(matchCostume([list[3]], 'Anis', '2026-07-01', null)).toBeNull() // released after: no guess
  })

  it('breaks a release tie by price', () => {
    const list = [
      costume({ costumeId: '1', priceUsd: 10 }),
      costume({ costumeId: '2', priceUsd: 25 }),
    ]
    expect(matchCostume(list, 'Anis', '2026-02-01', 24)?.costumeId).toBe('2')
  })
})
