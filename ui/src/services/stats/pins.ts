import { FACTS } from '@/services/stats/facts'
import type { Fact, Values } from '@/services/stats/facts'

// A pin is a fact with the filter values it was pinned under. Kept in this browser only: no server
// copy (root CLAUDE.md), so a new device starts with none.
export type Pin = { id: string; values: Values }

export const PIN_KEY = 'shiniri.pins'
export const PIN_CAP = 6

export const pinKey = (p: Pin) => `${p.id}${JSON.stringify(Object.entries(p.values).sort())}`
export const samePin = (a: Pin, b: Pin) => pinKey(a) === pinKey(b)
// The Facts page with this pin's fact and values; the page opens it with its rows unfolded.
export const detailsLink = (p: Pin) => ({
  path: '/stats/random',
  query: { fact: p.id, ...p.values },
})

// localStorage can throw on access (blocked site data) and hold anything, so every failure reads as
// no pins. Ids no longer in `facts` are dropped.
export function readPins(facts: Fact[] = FACTS, storage?: Pick<Storage, 'getItem'>): Pin[] {
  try {
    const raw: unknown = JSON.parse((storage ?? localStorage).getItem(PIN_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    const ids = new Set(facts.map((f) => f.id))
    return raw
      .filter(
        (p): p is Pin =>
          !!p &&
          typeof p.id === 'string' &&
          ids.has(p.id) &&
          !!p.values &&
          typeof p.values === 'object' &&
          Object.values(p.values).every((v) => typeof v === 'string'),
      )
      .slice(0, PIN_CAP)
  } catch {
    return []
  }
}

export function savePins(pins: Pin[], storage?: Pick<Storage, 'setItem'>): void {
  try {
    ;(storage ?? localStorage).setItem(PIN_KEY, JSON.stringify(pins))
  } catch {
    // Blocked storage: the pins last for this visit only.
  }
}
