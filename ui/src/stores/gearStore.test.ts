import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useGearStore } from './gearStore'

import { FURNACE_TAB, GEAR_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import type { GearItem } from '@/types/gear'

const DATE = '2026-11-19'

function fakeApi() {
  const values: Record<string, string[][]> = {
    "'AuditLog'!A1:D1": [['savedAt', 'form', 'ranges', 'rows']],
    "'AuditLog'!A:A": [['savedAt']],
    "'Gear'!A1:E1": [[...GEAR_TAB.headers]],
    "'Gear'!A:A": [['date'], ['x']],
    "'Furnace'!A1:J1": [[...FURNACE_TAB.headers]],
    "'Furnace'!A:A": [['date'], ['x'], ['x']],
  }
  return {
    getValues: vi.fn(async (_id: string, range: string) => values[range] ?? []),
    ensureRows: vi.fn<SheetsApi['ensureRows']>(async () => {}),
    batchUpdateValues: vi.fn<SheetsApi['batchUpdateValues']>(async (_id, data) => ({
      updatedRanges: data.map((d) => d.range),
    })),
  } satisfies SheetsApi
}

const pick: GearItem = { manufacturer: 'Tetra', classType: 'Attacker', slot: 'Gloves' }
const sac: GearItem = { manufacturer: 'Abnormal', classType: 'Supporter', slot: 'Boots' }

function setup() {
  const store = useGearStore()
  store.date = DATE
  return { store, api: fakeApi() }
}

beforeEach(() => setActivePinia(createPinia()))

describe('gearStore', () => {
  it('blocks saving without a date and names the first unfinished item', () => {
    const { store } = setup()
    store.setCount(2)
    store.setCard(0, pick)
    expect(store.firstIncomplete).toBe(2)
    store.setCard(1, pick)
    expect(store.firstIncomplete).toBe(0)
    store.date = ''
    expect(store.canSave).toBe(false)
  })

  it('saves an arms opening as one Gear row per item', async () => {
    const { store, api } = setup()
    store.setCount(3)
    store.activeCards.forEach((_, i) => store.setCard(i, pick))
    expect(store.canSave).toBe(true)
    await store.save(api)
    expect(api.batchUpdateValues).toHaveBeenCalledOnce()
    const data = api.batchUpdateValues.mock.calls[0][1]
    expect(data.map((d) => d.range)).toEqual(["'Gear'!A3:E5", "'AuditLog'!A2:D2"])
    expect(data[0].rows[0]).toEqual([DATE, 'Manufacturer Arms', 'Attacker', 'Tetra', 'Gloves'])
  })

  it('saves furnace attempts to Gear and Furnace in one write', async () => {
    const { store, api } = setup()
    store.setSource('furnace')
    store.setCard(0, { target: 'Pilgrim', sacrifices: [sac, sac] })
    store.setCard(0, { classType: 'Defender', slot: 'Torso' })
    await store.save(api)
    expect(store.lastSaved.map((l) => l.lines.length)).toEqual([1, 1])
    const data = api.batchUpdateValues.mock.calls[0][1]
    expect(data.map((d) => d.range)).toEqual([
      "'Gear'!A3:E3",
      "'Furnace'!A4:J4",
      "'AuditLog'!A2:D2",
    ])
    expect(data[1].rows[0]).toEqual([
      DATE,
      'Pilgrim',
      'Supporter',
      'Abnormal',
      'Boots',
      'Supporter',
      'Abnormal',
      'Boots',
      'Defender',
      'Torso',
    ])
  })

  it('clears the cards to one and keeps the source after saving', async () => {
    const { store, api } = setup()
    store.setSource('box')
    store.setCount(2)
    store.activeCards.forEach((_, i) => store.setCard(i, pick))
    await store.save(api)
    expect(store.status).toBe('saved')
    expect(store.source).toBe('box')
    expect(store.count).toBe(1)
    expect(store.cards).toHaveLength(1)
    expect(store.cards[0].classType).toBeNull()
    expect(store.lastSaved).toMatchObject([{ updatedRange: "'Gear'!A3:E4", count: 2 }])
    expect(store.lastSaved[0].lines).toHaveLength(2)
  })

  it('saves only the active cards and restores hidden picks when the count grows again', async () => {
    const { store, api } = setup()
    store.setCount(3)
    store.activeCards.forEach((_, i) => store.setCard(i, pick))
    store.setCount(1)
    expect(store.activeCards).toHaveLength(1)
    store.setCount(3)
    expect(store.activeCards[1].classType).toBe(pick.classType)
    store.setCount(1)
    await store.save(api)
    expect(api.batchUpdateValues.mock.calls[0][1][0].rows).toHaveLength(1)
  })

  it('removes one card and keeps the other picks', () => {
    const { store } = setup()
    store.setCount(3)
    store.setCard(2, pick)
    store.removeCard(1)
    expect(store.count).toBe(2)
    expect(store.cards[1].classType).toBe(pick.classType)
    store.removeCard(0)
    store.removeCard(0)
    expect(store.cards).toHaveLength(1)
  })

  it('copies the card above without sharing it, and restores a removed card', () => {
    const { store } = setup()
    store.setCount(2)
    store.setCard(0, pick)
    store.copyCard(1)
    expect(store.cards[1]).toEqual(store.cards[0])
    store.setCard(1, { classType: null })
    expect(store.cards[0].classType).toBe(pick.classType)
    const gone = store.cards[0]
    store.removeCard(0)
    store.restoreCard(0, gone)
    expect(store.count).toBe(2)
    expect(store.cards[0]).toEqual(gone)
  })

  it('clamps the count to 1..10', () => {
    const { store } = setup()
    store.setCount(11)
    expect(store.count).toBe(10)
    store.setCount(0)
    expect(store.count).toBe(1)
    store.setCount(Number.NaN)
    expect(store.count).toBe(1)
  })

  it('moves the furnace result to a new target, keeping its class', () => {
    const { store } = setup()
    store.setSource('furnace')
    store.setCard(0, { classType: 'Defender', slot: 'Torso' })
    store.setCard(0, { target: 'Pilgrim' })
    expect(store.cards[0]).toMatchObject({ manufacturer: 'Pilgrim', classType: 'Defender' })
    store.setCard(0, { target: 'Tetra' })
    expect(store.cards[0]).toMatchObject({ manufacturer: 'Tetra', slot: 'Torso' })
  })

  it('cannot save incomplete cards', () => {
    const { store } = setup()
    store.setCard(0, { manufacturer: 'Tetra', classType: 'Attacker' })
    expect(store.canSave).toBe(false)
  })

  it('keeps the cards and shows the error when the write fails', async () => {
    const { store, api } = setup()
    store.setCard(0, pick)
    api.batchUpdateValues.mockRejectedValueOnce(new Error('Sheets API 500: boom'))
    await store.save(api)
    expect(store.status).toBe('error')
    expect(store.error).toContain('boom')
    expect(store.cards[0]).toMatchObject(pick)
  })

  it('clears the last success line when a later save fails', async () => {
    const { store, api } = setup()
    store.setCard(0, pick)
    await store.save(api)
    store.setCard(0, pick)
    api.batchUpdateValues.mockRejectedValueOnce(new Error('Sheets API 500: boom'))
    await store.save(api)
    expect(store.lastSaved).toEqual([])
  })

  it('clears every card when the source changes, and keeps them when it does not', () => {
    const { store } = setup()
    store.setCard(0, pick)
    store.setSource('arms')
    expect(store.cards[0].classType).toBe(pick.classType)
    store.setSource('furnace')
    expect(store.cards[0].classType).toBeNull()
  })
})
