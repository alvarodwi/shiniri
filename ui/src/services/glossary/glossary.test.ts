import { describe, expect, it } from 'vitest'

import { annotate, define } from './glossary'

describe('annotate', () => {
  it('marks a term once, plurals included, longest term first', () => {
    const segs = annotate('How many overcores of Hard mode, any overcore?')
    expect(segs.filter((s) => s.term).map((s) => s.term)).toEqual(['overcore', 'hard mode'])
    expect(segs.map((s) => s.text).join('')).toBe('How many overcores of Hard mode, any overcore?')
  })
  it('leaves everyday words and app terms alone', () => {
    expect(annotate('How many pulls in a run, per filter?').every((s) => !s.term)).toBe(true)
  })
  it('defines a term without markdown', () => {
    expect(define('Spark')).toMatch(/^Exchanging 200 gold mileage/)
  })
})
