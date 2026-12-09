import { describe, expect, it } from 'vitest'

import { GACHA_RECAP_READS, gachaRecap, matchCostume, nikkeOfPackage } from './gachaRecap'

import type { Costume } from '@/services/costume/costumeDatabase'

type Cells = Record<string, unknown>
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

  it('shows net changes, hides zero ones, and spent gems from Event and Ordinary', () => {
    const r = run({
      Event: [{ date: '2026-12-05', gems: 3000, tickets: 2, pulls: 12, totalSsr: 1 }],
      Ordinary: [{ date: '2026-12-01', gems: 9999, totalSsr: 5 }], // baseline day: outside
    })
    expect(rows(r, 'Gems and vouchers')).toEqual([
      { label: 'Gems', value: '180', change: '+30' },
      { label: 'Gems spent on pulls', value: null, change: '-3,000' },
      { label: 'Tickets spent on pulls', value: null, change: '-2' },
    ])
    expect(rows(r, 'Mileage')).toEqual([])
    expect(rows(r, 'Pulls')).toEqual([{ label: 'Event (12 pulls)', value: null, change: '+1' }])
  })

  it('counts sparks per currency, Union Chip earning none', () => {
    const r = run({
      Exchange: [
        { date: '2026-12-03', source: 'Gold Mileage' },
        { date: '2026-12-04', source: 'Gold Mileage' },
        { date: '2026-12-04', source: 'Union Chip' },
      ],
    })
    expect(rows(r, 'Mileage')).toEqual([{ label: 'Gold sparks hit', value: null, change: '+2' }])
  })

  it('totals purchases by plain date and tracks a costume gacha toward 6', () => {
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
    const s = rows(r, 'Spending')
    expect(s[0].label).toBe('Spent, 2 purchases')
    expect(s.map((x) => x.label)).toContain('Anis Costume Gacha · 1 of 6')
    expect(s.map((x) => x.label)).toContain('Anis Event Pass (December)')
  })

  it('gains a costume when the 6th gacha row lands in the span', () => {
    const old = Array.from({ length: 5 }, () => ({
      date: '2026-11-20',
      packageName: 'Anis Costume Gacha',
      type: 'Costume Gacha',
      priceIdr: 1,
      priceUsd: 1,
    }))
    const r = run(
      {
        Spending: [
          ...old,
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
    expect(rows(r, 'Spending').some((x) => x.label.includes('of 6'))).toBe(false)
  })

  it('counts molds opened by type in the span only', () => {
    const r = run({
      Mold: [
        { date: '2026-12-03', moldType: 'Pilgrim Perfect Mold', pulls: 2, totalSsr: 1 },
        { date: '2026-12-01', moldType: 'Pilgrim Perfect Mold', pulls: 9, totalSsr: 0 },
      ],
    })
    expect(rows(r, 'Molds')).toContainEqual({
      label: 'Pilgrim Perfect Mold',
      value: null,
      change: '+2',
    })
  })

  it('shows the shards spent on Perfect and tower opens, none on a normal HQ open', () => {
    const r = run({
      Mold: [
        { date: '2026-12-03', moldType: 'HQ Perfect Mold', pulls: 3, totalSsr: 3 },
        { date: '2026-12-04', moldType: 'Elysion Mold', pulls: 2, totalSsr: 1 },
        { date: '2026-12-05', moldType: 'HQ Mold', pulls: 4, totalSsr: 1 },
      ],
    })
    const spent = rows(r, 'Molds').filter((x) => x.label.endsWith('spent'))
    expect(spent).toEqual([
      { label: 'HQ shards spent', value: null, change: '-150' },
      { label: 'Elysion shards spent', value: null, change: '-100' },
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
