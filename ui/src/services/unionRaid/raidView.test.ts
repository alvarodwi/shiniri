import { describe, expect, it } from 'vitest'

import { parseView, readLastView, rememberView } from './raidView'

describe('raidView', () => {
  it('opens on Union the first time, then on the last view', () => {
    const data: Record<string, string> = {}
    const storage = {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => void (data[k] = v),
    }
    expect(readLastView(storage)).toBe('union')
    rememberView('solo', storage)
    expect(readLastView(storage)).toBe('solo')
  })
  it('survives blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readLastView(blocked)).toBe('union')
    expect(() => rememberView('solo', blocked)).not.toThrow()
  })
  it('ignores an unknown value', () => {
    expect(parseView('nope')).toBeNull()
    expect(parseView('solo')).toBe('solo')
    expect(parseView('rush')).toBe('rush')
  })
})
