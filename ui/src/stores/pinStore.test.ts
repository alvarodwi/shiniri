import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { usePinStore } from './pinStore'

import { FACTS } from '@/services/stats/facts'
import { PIN_CAP } from '@/services/stats/pins'

const mem = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', mem())
  setActivePinia(createPinia())
})

describe('usePinStore', () => {
  it('pins, unpins and survives a reload with its filters', () => {
    const pin = { id: FACTS[0].id, values: { a: '1' } }
    const s = usePinStore()
    expect(s.toggle(pin)).toBe(true)
    expect(s.has(pin)).toBe(true)
    setActivePinia(createPinia())
    expect(usePinStore().pins).toEqual([pin])
    usePinStore().toggle(pin)
    expect(usePinStore().pins).toEqual([])
  })

  it('keeps one pin per fact and filter combination', () => {
    const s = usePinStore()
    s.toggle({ id: FACTS[0].id, values: { a: '1' } })
    s.toggle({ id: FACTS[0].id, values: { a: '2' } })
    expect(s.pins).toHaveLength(2)
  })

  it('refuses a pin past the cap but still unpins', () => {
    const s = usePinStore()
    for (let i = 0; i < PIN_CAP; i++) s.toggle({ id: FACTS[0].id, values: { i: String(i) } })
    expect(s.full).toBe(true)
    expect(s.toggle({ id: FACTS[0].id, values: { i: 'x' } })).toBe(false)
    expect(s.pins).toHaveLength(PIN_CAP)
    expect(s.toggle({ id: FACTS[0].id, values: { i: '0' } })).toBe(true)
    expect(s.full).toBe(false)
  })
})
