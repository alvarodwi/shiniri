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
  it('routes /stats/heatmap before /stats/:group', () => {
    expect(router.resolve('/stats/heatmap').params.group).toBeUndefined()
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
    expect(linkOf(stats, '/stats/heatmap')?.label).toBe('Heatmap')
    expect(linkOf(stats, '/stats/pulls')?.label).toBe('Report')
  })
  it('points every link at a page and every group at one of its links', () => {
    for (const g of NAV) {
      expect(g.links.map((l) => l.to)).toContain(g.to)
      for (const l of g.links) {
        expect(router.resolve(l.to).matched.at(-1)?.components?.default, l.to).toBeTruthy()
        expect(groupOf(l.to)?.key, l.to).toBe(g.key)
      }
    }
  })
})
