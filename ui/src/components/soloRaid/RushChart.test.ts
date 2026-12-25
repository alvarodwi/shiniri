import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import RushChart from './RushChart.vue'

import type { Rank, SoloRecord } from '@/services/soloRaid/soloRaidRows'

const season = (n: number, rank: Rank | null): SoloRecord => ({
  season: n,
  month: '2026-10',
  boss: 'Kraken',
  weakness: 'Water',
  damage: 1,
  rank,
  notes: '',
})
const chart = (...ranks: (Rank | null)[]) =>
  mount(RushChart, { props: { seasons: ranks.map((r, i) => season(31 + i, r)) } })

type Chart = ReturnType<typeof chart>
const label = (c: Chart) => c.get('[role=img]').attributes('aria-label')
/** Every word written on the chart: the guides, then the points, then the seasons. */
const written = (c: Chart) =>
  c
    .findAll('span')
    .map((s) => s.text())
    .filter(Boolean)
const topOf = (c: Chart, words: string) =>
  parseFloat(
    c
      .findAll('span')
      .find((s) => s.text() === words)!
      .attributes('style')!
      .match(/top: ([\d.]+)%/)![1],
  )

describe('RushChart', () => {
  it('names each season and its rank', () => {
    const c = chart({ pct: 2.5 }, { pct: 0, place: 40 }, null)
    expect(label(c)).toBe('Rank per season: season 31 2.50%, season 32 #40, season 33 no rank yet')
  })

  it('writes a placement, and a % only when no neighbour has a rank', () => {
    expect(written(chart({ pct: 2.5 }, { pct: 0, place: 40 }))).toEqual([
      '3%',
      '10%',
      '#40',
      '31',
      '32',
    ])
    expect(written(chart({ pct: 2.5 }, null, { pct: 7 }, { pct: 8 }))).toEqual([
      '3%',
      '10%',
      '2.50%',
      '31',
      '32',
      '33',
      '34',
    ])
    expect(written(chart({ pct: 5 }))).toEqual(['3%', '10%', '5.00%', '31'])
  })

  it('has only its guides and seasons when no rank is known', () => {
    const c = chart(null, null)
    expect(label(c)).toBe('Rank per season: season 31 no rank yet, season 32 no rank yet')
    expect(written(c)).toEqual(['3%', '10%', '31', '32'])
  })

  it('puts a better rank higher, and keeps a rank worse than 10% on the chart', () => {
    const c = chart({ pct: 0, place: 3 }, null, { pct: 60 })
    const tops = ['#3', '3%', '10%', '60.00%'].map((words) => topOf(c, words))
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    expect(tops.at(-1)).toBeLessThan(100)
  })
})
