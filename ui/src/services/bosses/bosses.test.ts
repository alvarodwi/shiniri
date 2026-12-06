import { describe, expect, it } from 'vitest'

import { WEAK_TO, findRid, propertyOf, readBosses, toProperty, weakTo } from './bosses'

const lookup = {
  Kraken: { Iron: 'bbg004_dmtr', Fire: 'bbg004_hsta' },
  'Land Eater': { Water: 'ebg001', Fire: 'ebg001_hsta' },
}

describe('property cycle', () => {
  it('goes both ways for every element', () => {
    for (const [p, w] of Object.entries(WEAK_TO)) expect(propertyOf(w)).toBe(p)
    expect(propertyOf('Water')).toBe('Fire')
    expect(propertyOf('')).toBeNull()
  })

  it('reads the API spelling', () => {
    expect(toProperty('Electronic')).toBe('Electric')
    expect(toProperty('Fire')).toBe('Fire')
    expect(toProperty('nope')).toBeNull()
    expect(weakTo('Electronic')).toBe('Iron')
    expect(weakTo('')).toBe('')
  })
})

describe('findRid', () => {
  it('matches name and property', () => {
    expect(findRid(lookup, 'Kraken', 'Fire')).toBe('bbg004_hsta')
  })

  it('falls back to case-insensitive, trimmed names', () => {
    expect(findRid(lookup, '  land eater ', 'Water')).toBe('ebg001')
  })

  it('drops a Union Raid variant code', () => {
    expect(findRid(lookup, 'Kraken D.M.T.R.', 'Iron')).toBe('bbg004_dmtr')
    expect(findRid(lookup, 'Land Eater A.N.M.I', 'Fire')).toBe('ebg001_hsta')
    const h = { 'Material H': { Iron: 'ebg002_dmtr' } } // a one-letter last word is no code
    expect(findRid(h, 'Material H D.M.T.R.', 'Iron')).toBe('ebg002_dmtr')
    expect(findRid(h, 'material h', 'Iron')).toBe('ebg002_dmtr')
  })

  it('gives a known boss its first image when the property misses', () => {
    expect(findRid(lookup, 'Kraken', 'Wind')).toBe('bbg004_dmtr')
    expect(findRid(lookup, 'Kraken', null)).toBe('bbg004_dmtr')
  })

  it('is null for an unknown boss, a blank name or an empty lookup', () => {
    expect(findRid(lookup, 'Brand New Boss', 'Fire')).toBeNull()
    expect(findRid(lookup, '', 'Fire')).toBeNull()
    expect(findRid({}, 'Kraken', 'Iron')).toBeNull()
  })
})

describe('readBosses', () => {
  it('is empty on any failure', async () => {
    expect(await readBosses(async () => new Response('', { status: 404 }))).toEqual({})
    expect(await readBosses(async () => new Response('<html>'))).toEqual({})
    expect(await readBosses(async () => new Response('[]'))).toEqual({})
    expect(await readBosses(async () => new Response(JSON.stringify(lookup)))).toEqual(lookup)
  })
})
