import { describe, expect, it } from 'vitest'

import { noteTilt, stickerStyle } from './sticker'

describe('sticker placement', () => {
  it('is the same for the same index on every call', () => {
    expect(stickerStyle(3)).toEqual(stickerStyle(3))
    expect(stickerStyle(1)).not.toEqual(stickerStyle(2))
  })
  it('wraps past the list and below zero', () => {
    expect(stickerStyle(8)).toEqual(stickerStyle(0))
    expect(stickerStyle(-1)).toEqual(stickerStyle(7))
  })
  it('keeps notes within one degree', () => {
    for (let i = -10; i < 10; i++) expect(Math.abs(noteTilt(i))).toBeLessThanOrEqual(1)
  })
})
