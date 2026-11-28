import { describe, expect, it } from 'vitest'

import { formsOf } from './entries'

describe('formsOf', () => {
  it('adds unknown forms after the known ones', () => {
    const entries = [{ savedAt: 'x', form: 'Mystery', ranges: '', rows: '1' }]
    expect(formsOf('Journal', entries)).toEqual(['Anomaly', 'Gear', 'Level', 'SoloRaid', 'Mystery'])
  })
})
