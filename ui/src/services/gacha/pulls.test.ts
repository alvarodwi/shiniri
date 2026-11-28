import { describe, expect, it } from 'vitest'

import { pulls, splitPulls } from './pulls'

const c = (gems: string, tix: string) => ({ gems, tix })

describe('splitPulls', () => {
  it('pays every pull in gems by default', () => {
    expect(splitPulls('20', '')).toEqual({ gems: '6000', tix: '0' })
  })

  it('lets tix replace gems pull for pull', () => {
    expect(splitPulls('20', '5')).toEqual({ gems: '4500', tix: '5' })
  })

  it('caps tix at the pull count, which zeroes the gems', () => {
    expect(splitPulls('3', '9')).toEqual({ gems: '0', tix: '3' })
  })

  it('blanks both while pulls is blank', () => {
    expect(splitPulls('', '5')).toEqual({ gems: '', tix: '' })
  })
})

describe('pulls', () => {
  it('counts 300 gems as one pull on top of tix', () => {
    expect(pulls(c('600', '3'))).toEqual({ gems: 600, tix: 3, times: 5 })
  })

  it('trims and counts a blank currency as 0', () => {
    expect(pulls(c(' 300 ', ''))).toEqual({ gems: 300, tix: 0, times: 1 })
  })

  it('is null for blank, non-multiple and negative amounts', () => {
    expect(pulls(c('', ''))).toBeNull()
    expect(pulls(c('150', '1'))).toBeNull()
    expect(pulls(c('-300', '1'))).toBeNull()
  })
})
