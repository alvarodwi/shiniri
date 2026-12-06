import { describe, expect, it } from 'vitest'

import type { Fact } from './facts'
import { PIN_CAP, PIN_KEY, detailsLink, readPins, samePin, savePins } from './pins'

const facts = [{ id: 'a' }, { id: 'b' }] as Fact[]
const store = (raw: string | null) => ({ getItem: () => raw })

describe('readPins', () => {
  it('reads saved pins with their filter values', () => {
    const pins = [{ id: 'a', values: { year: '2026' } }]
    expect(readPins(facts, store(JSON.stringify(pins)))).toEqual(pins)
  })

  it('drops ids that no longer exist', () => {
    const raw = JSON.stringify([
      { id: 'gone', values: {} },
      { id: 'b', values: {} },
    ])
    expect(readPins(facts, store(raw))).toEqual([{ id: 'b', values: {} }])
  })

  it('reads nothing from empty, broken or blocked storage', () => {
    expect(readPins(facts, store(null))).toEqual([])
    expect(readPins(facts, store('{nope'))).toEqual([])
    expect(readPins(facts, store('{"id":"a"}'))).toEqual([])
    expect(
      readPins(facts, {
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toEqual([])
  })

  it('drops malformed entries and caps the list', () => {
    const many = Array.from({ length: PIN_CAP + 2 }, () => ({ id: 'a', values: {} }))
    const raw = JSON.stringify([{ id: 'a', values: { x: 1 } }, null, ...many])
    expect(readPins(facts, store(raw))).toHaveLength(PIN_CAP)
  })
})

describe('savePins', () => {
  it('round-trips through readPins', () => {
    let saved = ''
    const pins = [{ id: 'a', values: { year: '2026', tab: 'x' } }]
    savePins(pins, { setItem: (k, v) => (expect(k).toBe(PIN_KEY), (saved = v)) })
    expect(readPins(facts, store(saved))).toEqual(pins)
  })

  it('survives blocked storage', () => {
    expect(() =>
      savePins([], {
        setItem: () => {
          throw new Error('blocked')
        },
      }),
    ).not.toThrow()
  })
})

describe('samePin', () => {
  it('compares id and values, whatever the key order', () => {
    expect(
      samePin({ id: 'a', values: { x: '1', y: '2' } }, { id: 'a', values: { y: '2', x: '1' } }),
    ).toBe(true)
    expect(samePin({ id: 'a', values: { x: '1' } }, { id: 'a', values: { x: '2' } })).toBe(false)
    expect(samePin({ id: 'a', values: {} }, { id: 'b', values: {} })).toBe(false)
  })
})

describe('detailsLink', () => {
  it('carries the fact id and every value, a custom range as is', () => {
    const pin = { id: 'a', values: { nikke: 'Rapi', range: '2025-01-01..2025-02-01' } }
    expect(detailsLink(pin)).toEqual({
      path: '/stats/random',
      query: { fact: 'a', nikke: 'Rapi', range: '2025-01-01..2025-02-01' },
    })
  })
})
