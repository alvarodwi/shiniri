import { describe, expect, it } from 'vitest'

import { NAV, groupOf } from './nav'

describe('groupOf', () => {
  it('finds the group from the path', () => {
    expect(groupOf('/journal/gear')?.key).toBe('journal')
    expect(groupOf('/gacha/costumes')?.key).toBe('gacha')
    expect(groupOf('/info/log')?.key).toBe('info')
    expect(groupOf('/info/news')?.key).toBe('info')
  })
  it('returns null for an unknown path', () => {
    expect(groupOf('/nowhere')).toBeNull()
  })
  it('puts Info, Facts, Stats last; Facts and Stats have no sub links', () => {
    const keys = NAV.map((g) => g.key)
    expect(keys.slice(-3)).toEqual(['info', 'facts', 'stats'])
    expect(NAV.find((g) => g.key === 'facts')?.links).toEqual([])
    expect(NAV.find((g) => g.key === 'stats')?.links).toEqual([])
    expect(groupOf('/facts')?.key).toBe('facts')
    expect(groupOf('/stats')?.key).toBe('stats')
    expect(groupOf('/stats/pulls')?.key).toBe('stats')
  })
  it('gives each group its sub links', () => {
    const links = (k: string) => NAV.find((g) => g.key === k)?.links.map((l) => l.label)
    expect(links('info')).toEqual(['News', 'Log'])
    expect(links('journal')).toEqual(['Anomaly', 'Gear', 'Equip', 'Level', 'Outpost', 'Raid'])
    expect(links('gacha')).toEqual(['Pulls', 'Costumes', 'Banners', 'Spending'])
  })
})
