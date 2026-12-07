import { describe, expect, it } from 'vitest'

import { placement } from './iconFit'

const centre = (p: ReturnType<typeof placement>, g: { x0: number; x1: number; w: number }) =>
  parseFloat(p.left) / 100 + (((g.x0 + g.x1) / 2 / g.w) * parseFloat(p.width)) / 100

describe('placement', () => {
  it('fills the box with a square glyph that covers its canvas', () => {
    const p = placement({ w: 100, h: 100, x0: 0, y0: 0, x1: 100, y1: 100 })
    expect(p).toEqual({ width: '100.00%', height: '100.00%', left: '0.00%', top: '0.00%' })
  })

  it('puts an off-centre glyph in the middle of the box', () => {
    const g = { w: 100, h: 100, x0: 0, y0: 0, x1: 50, y1: 100 }
    expect(centre(placement(g), g)).toBeCloseTo(0.5, 2)
  })

  it('draws a thin glyph lighter than a round one', () => {
    const thin = placement({ w: 42, h: 99, x0: 0, y0: 0, x1: 42, y1: 99 })
    expect(parseFloat(thin.height)).toBeLessThan(100)
  })
})
