import { describe, expect, it } from 'vitest'

import { balanceTrack, mileageBalance, readMileages, stockBalance } from './mileage'

import { MOCK_SHEETS } from '@/services/mock/fixtures'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { table } from '@/services/sheets/testTables'
import type { ReadCell } from '@/types/sheet'

const PROFILE = table('date silverMileage goldMileage', [
  ['2026-11-19', 120, 150],
  ['2026-11-18', 100, 999], // older, even listed later
])
const EVENT = table('date gems tickets pulls', [
  ['2026-11-19', 0, 10, 10], // same day: skipped
  ['2026-11-20', 0, 40, 40],
  ['2026-11-21', 3000, 20, 30],
])
const ORDINARY = table('date gems tickets pulls', [['2026-11-20', 0, 5, 5]])
const EXCHANGE = table('date nikke source', [
  ['2026-11-21', 'Rapi', 'Gold Mileage'],
  ['2026-11-19', 'Rapi', 'Gold Mileage'], // same day: skipped
  ['2026-11-22', 'Flora', 'Silver Mileage'],
])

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
    expect(mileageBalance({}, EVENT, EXCHANGE, 'gold')).toBeNull()
    expect(
      mileageBalance(table('date goldMileage', [['2026-11-19', '']]), EVENT, EXCHANGE, 'gold'),
    ).toBeNull()
  })

  it('reads serial dates', () => {
    // 46345 is 2026-11-19
    const p = table('date goldMileage', [['46345', 10]])
    expect(mileageBalance(p, table('date pulls', [[46346, 1]]), {}, 'gold')).toEqual({
      balance: 11,
      since: '2026-11-19',
    })
  })
})

describe('stockBalance', () => {
  const row = (date: string, ...v: ReadCell[]) =>
    table('date paidGems freeGems recruitVouchers advRecruitVouchers', [[date, ...v]])
  const profile = row('2026-11-19', 1000, 500, 20, 7)
  const ordinary = table('date gems tickets', [
    ['2026-11-19', 600, 9],
    ['2026-11-20', 900, 3],
  ])

  it('takes later Event and Ordinary spend off gems, and each page its own vouchers', () => {
    expect(stockBalance(profile, EVENT, ordinary, 'gems')).toEqual({
      balance: 1500 - 3000 - 900,
      since: '2026-11-19',
    })
    expect(stockBalance(profile, EVENT, ordinary, 'advVouchers')?.balance).toBe(7 - 40 - 20)
    expect(stockBalance(profile, EVENT, ordinary, 'vouchers')?.balance).toBe(20 - 3)
  })

  it('is null without a snapshot holding a number', () => {
    expect(stockBalance(row('2026-11-19', '', '', '', ''), EVENT, ordinary, 'gems')).toBeNull()
  })
})

describe('balanceTrack', () => {
  it('hatches a spend against what the balance had, so a bigger spend hatches more', () => {
    expect(balanceTrack(27450, 27150, 300)).toMatchObject({ lo: 27150 / 27450, hi: 1, gain: false })
    expect(balanceTrack(27450, 150, 300)).toMatchObject({ lo: 150 / 27450, hi: 1, gain: false })
    expect(balanceTrack(13, 3, 1)).toMatchObject({ lo: 3 / 13, hi: 1, now: 3, max: 13 })
  })
  it('shows a gain inside the step it lands in, starting at 0 when it crosses one', () => {
    expect(balanceTrack(50, 150, 200)).toEqual({
      lo: 0.25,
      hi: 0.75,
      gain: true,
      now: 150,
      max: 200,
    })
    expect(balanceTrack(150, 350, 200)).toEqual({ lo: 0, hi: 0.75, gain: true, now: 150, max: 200 })
  })
  it('has no bar when nothing changes, a gain has no step, or the balance goes negative', () => {
    expect(balanceTrack(165, 165, 200)).toBeNull()
    expect(balanceTrack(3, 5, 1)).toBeNull()
    expect(balanceTrack(165, -35, 200)).toBeNull()
  })
})

describe('readMileages', () => {
  it('reads every balance from the mock sheet', async () => {
    const read = await readMileages(createMockSheetsApi(MOCK_SHEETS))
    expect(read.gold?.since).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(read.gems?.since).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
