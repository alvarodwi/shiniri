import { WEAKNESSES } from '@/types/soloRaid'
import type { Weakness } from '@/types/soloRaid'

// A raid boss's own element; same five values as a weakness (see GLOSSARY: Property).
export type Property = Weakness

// The fixed cycle: a boss is weak to what beats its property.
export const WEAK_TO: Record<Property, Weakness> = {
  Fire: 'Water',
  Water: 'Electric',
  Electric: 'Iron',
  Iron: 'Wind',
  Wind: 'Fire',
}

export const propertyOf = (w: string): Property | null =>
  WEAKNESSES.find((p) => WEAK_TO[p] === w) ?? null

// A property as the sheet holds it; the API's "Electronic" shows as "Electric".
export function toProperty(raw: string): Property | null {
  const p = raw === 'Electronic' ? 'Electric' : raw
  return (WEAKNESSES as readonly string[]).includes(p) ? (p as Property) : null
}

export const weakTo = (raw: string): Weakness | '' => {
  const p = toProperty(raw)
  return p ? WEAK_TO[p] : ''
}

// bosses.json: boss name -> property -> bestiary image id (rid), written by `tools/assets.py --only boss`.
export type BossLookup = Record<string, Record<string, string>>

// Union Raid names carry the variant's code ("Material H D.M.T.R."); the property already picks it.
const plain = (name: string) =>
  name
    .trim()
    .replace(/\s[a-z](?:\.[a-z])+\.?$/i, '')
    .trimEnd()
    .toLowerCase()

// Exact name, then case-insensitive, trimmed and without a variant code. A known boss with no image
// for the property gets its first image: same boss, other colours. Null means the initial tile.
export function findRid(
  lookup: BossLookup,
  name: string,
  property: Property | null,
): string | null {
  const key = plain(name)
  const byProperty = lookup[name] ?? Object.entries(lookup).find(([n]) => plain(n) === key)?.[1]
  if (!key || !byProperty) return null
  return (property && byProperty[property]) || Object.values(byProperty)[0] || null
}

// Any failure (missing file, bad JSON) is an empty lookup, so every boss keeps its initial.
export async function readBosses(get: typeof fetch = fetch): Promise<BossLookup> {
  try {
    const res = await get(`${import.meta.env.BASE_URL}bosses.json`)
    if (!res.ok) return {}
    const data: unknown = await res.json()
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as BossLookup) : {}
  } catch {
    return {}
  }
}
