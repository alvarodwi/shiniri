import { describe, expect, it } from 'vitest'

import { mileageBalance, stockBalance } from './mileage'

import { PROFILE_TAB } from '@/config/sheets'
import { HQ_SHARDS_AT, hqShardsOf } from '@/services/molds/moldRows'

const profileRow = (date: string, silver: unknown, gold: unknown) =>
  PROFILE_TAB.headers.map((h) =>
    h === 'date' ? date : h === 'silverMileage' ? silver : h === 'goldMileage' ? gold : '',
  )
const H = ['header']
const PROFILE = [
  H,
  profileRow('2026-11-19', 120, 150),
  profileRow('2026-11-18', 100, 999), // older, even listed later
]
// Event: [date, rateUpName, rateUpType, gems, tickets, pulls, ...]
const EVENT = [
  H,
  ['2026-11-19', 'A', 'Regular', 0, 10, 10], // same day: skipped
  ['2026-11-20', 'A', 'Regular', 0, 40, 40],
  ['2026-11-21', 'A', 'Regular', 3000, 20, 30],
]
// Ordinary: [date, gems, tickets, pulls, ...]
const ORDINARY = [H, ['2026-11-20', 0, 5, 5]]
const EXCHANGE = [
  H,
  ['2026-11-21', 'Rapi', 'Gold Mileage', ''],
  ['2026-11-19', 'Rapi', 'Gold Mileage', ''], // same day: skipped
  ['2026-11-22', 'Flora', 'Silver Mileage', ''],
]

describe('mileageBalance', () => {
  it('adds later pulls and takes 200 per later exchange of that kind', () => {
    expect(mileageBalance(PROFILE, EVENT, EXCHANGE, 'gold')).toEqual({
      balance: 150 + 40 + 30 - 200,
      since: '2026-11-19',
    })
    expect(mileageBalance(PROFILE, ORDINARY, EXCHANGE, 'silver')).toEqual({
      balance: 120 + 5 - 200,
      since: '2026-11-19',
    })
  })

  it('is null without a usable Profile row', () => {
    expect(mileageBalance([H], EVENT, EXCHANGE, 'gold')).toBeNull()
    expect(
      mileageBalance([H, profileRow('2026-11-19', '', '')], EVENT, EXCHANGE, 'gold'),
    ).toBeNull()
  })

  it('reads serial dates', () => {
    // 46345 is 2026-11-19
    const p = [H, profileRow('46345', 0, 10)]
    expect(mileageBalance(p, [H, [46346, '', '', 0, 1, 1]], [H], 'gold')).toEqual({
      balance: 11,
      since: '2026-11-19',
    })
  })
})

describe('hqShardsOf', () => {
  it('starts at the calibration and counts only rows from its date', () => {
    // Mold: [date, moldType, pulls, totalSsr, ...]
    const rows = [
      H,
      ['2026-10-24', 'HQ Mold', 4, 0], // before: already in the reading
      [HQ_SHARDS_AT.date, 'HQ Mold', 10, 3],
      ['2099-01-01', 'Yellow Mold', 10, 0],
      ['2099-01-02', 'HQ Perfect Mold', 1, 1],
    ]
    expect(hqShardsOf(rows)).toBe(HQ_SHARDS_AT.shards + 7 * 12 - 50)
    expect(hqShardsOf([H])).toBe(HQ_SHARDS_AT.shards)
  })
})

describe('stockBalance', () => {
  const row = (date: string, paid: unknown, free: unknown, voucher: unknown, adv: unknown) =>
    PROFILE_TAB.headers.map((h) =>
      h === 'date'
        ? date
        : h === 'paidGems'
          ? paid
          : h === 'freeGems'
            ? free
            : h === 'recruitVouchers'
              ? voucher
              : h === 'advRecruitVouchers'
                ? adv
                : '',
    )
  const profile = [H, row('2026-11-19', 1000, 500, 20, 7)]
  const ordinary = [H, ['2026-11-19', 600, 9], ['2026-11-20', 900, 3]]

  it('takes later Event and Ordinary spend off gems, and each page its own vouchers', () => {
    expect(stockBalance(profile, EVENT, ordinary, 'gems')).toEqual({
      balance: 1500 - 3000 - 900,
      since: '2026-11-19',
    })
    expect(stockBalance(profile, EVENT, ordinary, 'advVouchers')?.balance).toBe(7 - 40 - 20)
    expect(stockBalance(profile, EVENT, ordinary, 'vouchers')?.balance).toBe(20 - 3)
  })

  it('is null without a snapshot holding a number', () => {
    expect(stockBalance([H, row('2026-11-19', '', '', '', '')], EVENT, ordinary, 'gems')).toBeNull()
  })
})
