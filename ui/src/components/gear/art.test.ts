import { describe, expect, it } from 'vitest'

import { moldArt, recycleArt } from './art'

describe('art files', () => {
  it('names a mold or its Perfect variant by sheet type', () => {
    expect(moldArt('HQ Perfect Mold')).toMatch(/items\/molds\/perfect_hq_mold\.webp$/)
    expect(moldArt('Elysion Mold')).toMatch(/items\/molds\/elysion_mold\.webp$/)
  })
  it('gives Personal the plain recycle console', () => {
    expect(recycleArt('Personal')).toMatch(/recycle\/recycle_console\.webp$/)
    expect(recycleArt('Abnormal')).toMatch(/recycle\/abnormal_console\.webp$/)
  })
})
