import { describe, expect, it } from 'vitest'

import { bannerTypeOf, canDrop } from './eventPool'

import type { Nikke } from '@/services/nikke/nikkeDatabase'
import type { EventEntry } from '@/types/event'

const anne = {
  name: 'Anne',
  manufacturer: 'MISSILIS',
  releaseDate: '2022-12-15',
  limited: true,
  overspec: false,
} as Nikke
const on = (date: string, rateUpType = 'Winter Limited') =>
  canDrop(anne, { date, rateUpType, rateUpName: '' } as EventEntry)

describe('canDrop', () => {
  it('carries an old seasonal unit over from the next year on', () => {
    expect(on('2022-12-20')).toBe(false)
    expect(on('2023-12-14')).toBe(true)
  })

  it('does not rule it out while the date is half typed', () => {
    for (const date of ['', '0002-12-14', '0202-12-14']) expect(on(date)).toBe(true)
    expect(on('', 'Regular')).toBe(false)
  })
})

describe('bannerTypeOf', () => {
  const unit = (manufacturer: string, releaseDate: string, limited: boolean, overspec: boolean) =>
    ({ manufacturer, releaseDate, limited, overspec }) as Nikke

  // Real Event rows of the sheet, one per rule and per trap.
  it.each([
    [
      'an Abnormal unit, even one released in summer',
      unit('ABNORMAL', '2025-06-12', true, false),
      'Collaboration Limited',
    ],
    ['a December limited', unit('ELYSION', '2025-12-11', true, false), 'Winter Limited'],
    [
      'a summer limited, rerun in September',
      unit('TETRA', '2023-08-03', true, false),
      'Summer Limited',
    ],
    [
      'a summer limited overspec',
      unit('PILGRIM', '2025-07-17', true, true),
      'Summer Pilgrim Limited',
    ],
    [
      'an overspec outside the PILGRIM manufacturer',
      unit('ELYSION', '2025-01-01', false, true),
      'Pilgrim Limited',
    ],
    [
      'an overspec released in summer but not limited',
      unit('PILGRIM', '2023-07-01', false, true),
      'Pilgrim Limited',
    ],
    ['a plain unit released in December', unit('MISSILIS', '2024-12-12', false, false), 'Regular'],
    ['a limited unit with no release date yet', unit('ELYSION', '', true, false), 'Regular'],
    ['no rate-up', undefined, 'Regular'],
  ])('%s', (_, n, type) => expect(bannerTypeOf(n)).toBe(type))
})
