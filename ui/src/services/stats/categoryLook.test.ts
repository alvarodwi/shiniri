import { describe, expect, it } from 'vitest'

import { HERO_EMOJI, REPORT_LOOK } from './categoryLook'

import { GROUPS } from '@/services/report'
import { HERO } from '@/services/report/hero'

// The looks are keyed by report ids and labels; a rename there would silently drop a sticker.
describe('categoryLook', () => {
  it('gives every report group a look, and no stale ones', () => {
    expect(Object.keys(REPORT_LOOK).sort()).toEqual(GROUPS.map((g) => g.id).sort())
  })

  it('keys HERO_EMOJI by the overview line labels', () => {
    const labels = HERO.blocks.flatMap((b) => b.lines.map((l) => l.label))
    expect(Object.keys(HERO_EMOJI).sort()).toEqual([...labels].sort())
  })
})
