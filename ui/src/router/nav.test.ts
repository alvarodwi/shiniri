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
  it('puts Info before Stats; Stats has no sub links', () => {
    const keys = NAV.map((g) => g.key)
    expect(keys.indexOf('info')).toBe(keys.indexOf('stats') - 1)
    expect(NAV.find((g) => g.key === 'stats')?.links).toEqual([])
    expect(groupOf('/stats')?.key).toBe('stats')
  })
  it('gives each group its sub links', () => {
    const links = (k: string) => NAV.find((g) => g.key === k)?.links.map((l) => l.label)
    expect(links('info')).toEqual(['News', 'Log'])
    expect(links('journal')).toEqual(['Anomaly', 'Gear', 'Equip', 'Level', 'Raid'])
    expect(links('gacha')).toEqual(['Pulls', 'Costumes', 'Banners', 'Spending'])
  })
})
