import { describe, expect, it } from 'vitest'

import { isNearBottom } from './nearBottom'

describe('isNearBottom', () => {
  it('is near when the sentinel is on screen', () => expect(isNearBottom(300, 800)).toBe(true))
  it('is near just inside the margin', () => expect(isNearBottom(1200, 800)).toBe(true))
  it('is not near beyond the margin', () => expect(isNearBottom(1201, 800)).toBe(false))
  it('is near when the sentinel is already scrolled past', () =>
    expect(isNearBottom(-50, 800)).toBe(true))
})
