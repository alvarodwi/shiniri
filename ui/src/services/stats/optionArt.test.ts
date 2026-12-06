import { describe, expect, it } from 'vitest'

import { isAny, optionArt } from '@/services/stats/optionArt'

describe('optionArt', () => {
  it('finds art for known options and none for the rest', () => {
    expect(optionArt('Elysion')?.src).toContain('icn_corp_elysion')
    expect(optionArt('Fire')?.mono).toBe(false)
    expect(optionArt('Burst II')?.src).toContain('burst2')
    expect(optionArt('Kraken')?.src).toContain('bbg004_dmtr')
    expect(optionArt('Normal')).toBeNull()
  })
  it('reads the any spellings', () => {
    for (const v of ['any boss', 'any non-Perfect mold', 'any rate-up']) expect(isAny(v)).toBe(true)
    expect(isAny('Anything')).toBe(false)
  })
})
