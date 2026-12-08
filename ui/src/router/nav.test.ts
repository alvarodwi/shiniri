import { describe, expect, it } from 'vitest'

import { router } from './index'
import { NAV, groupOf, linkOf } from './nav'

describe('groupOf', () => {
  it('finds the group from the path', () => {
    expect(groupOf('/journal/gear')?.key).toBe('journal')
    expect(groupOf('/gacha/costumes')?.key).toBe('gacha')
    expect(groupOf('/info/log')?.key).toBe('info')
    expect(groupOf('/info/news')?.key).toBe('info')
  })
  it('routes /stats/gacha-heatmap before /stats/:group', () => {
    expect(router.resolve('/stats/gacha-heatmap').params.group).toBeUndefined()
    expect(router.resolve('/stats/pulls-heatmap').params.group).toBe('pulls-heatmap')
  })
  it('returns null for an unknown path', () => {
    expect(groupOf('/nowhere')).toBeNull()
  })
  it('puts Info, Stats last; Stats holds Random and the Report', () => {
    const keys = NAV.map((g) => g.key)
    expect(keys.slice(-2)).toEqual(['info', 'stats'])
    expect(groupOf('/stats')?.key).toBe('stats')
    expect(groupOf('/stats/random')?.key).toBe('stats')
    expect(groupOf('/stats/pulls')?.key).toBe('stats')
  })
  it('marks the open sub-page, a Report section under Report', () => {
    const stats = NAV.find((g) => g.key === 'stats')!
    expect(linkOf(stats, '/stats/random')?.label).toBe('Facts')
    expect(linkOf(stats, '/stats')?.label).toBe('Report')
    expect(linkOf(stats, '/stats/gacha-heatmap')?.label).toBe('Gacha Heatmap')
    expect(linkOf(stats, '/stats/pulls')?.label).toBe('Report')
  })
  it('gives each group its sub links', () => {
    const links = (k: string) => NAV.find((g) => g.key === k)?.links.map((l) => l.label)
    expect(links('info')).toEqual(['News', 'Log', 'Database'])
    expect(links('journal')).toEqual([
      'Anomaly',
      'Gear',
      'Equip',
      'Level',
      'Outpost',
      'Raid',
      'Recap',
    ])
    expect(links('gacha')).toEqual(['Pulls', 'Costumes', 'Banners', 'Spending', 'Recap'])
    expect(links('stats')).toEqual(['Facts', 'Report', 'Gacha Heatmap'])
  })
})
