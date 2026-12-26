import { afterEach, describe, expect, it, vi } from 'vitest'

import { measureIcon, placement } from './iconFit'

import { cutOut, serveImage } from '@/testing/images'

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

afterEach(() => void vi.restoreAllMocks())

// Each address is measured once for the whole file, so every test uses its own.
describe('measureIcon', () => {
  it('finds the glyph on its canvas', async () => {
    serveImage('/found.webp', cutOut([6, 9], [1, 2, 4, 8]))
    expect(await measureIcon('/found.webp')).toEqual({ w: 6, h: 9, x0: 1, y0: 2, x1: 4, y1: 8 })
  })

  it('measures an address only once', async () => {
    serveImage('/once.webp', cutOut([4, 4], [0, 0, 2, 2]))
    const first = await measureIcon('/once.webp')
    serveImage('/once.webp', cutOut([4, 4], [0, 0, 4, 4]))
    expect(first).not.toBeNull()
    expect(await measureIcon('/once.webp')).toEqual(first)
  })

  it('gives nothing for a missing file or an empty image', async () => {
    expect(await measureIcon('/missing.webp')).toBeNull()
    serveImage('/empty.webp', cutOut([4, 4], [0, 0, 0, 0]))
    expect(await measureIcon('/empty.webp')).toBeNull()
  })

  it('gives nothing when the canvas is blocked', async () => {
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    serveImage('/no-canvas.webp', cutOut([4, 4], [0, 0, 4, 4]))
    expect(await measureIcon('/no-canvas.webp')).toBeNull()
    canvas.mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    serveImage('/blocked.webp', cutOut([4, 4], [0, 0, 4, 4]))
    expect(await measureIcon('/blocked.webp')).toBeNull()
  })
})
