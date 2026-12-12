export type RaidViewKey = 'solo' | 'rush' | 'union'

export const RAID_VIEWS: readonly { key: RaidViewKey; label: string }[] = [
  { key: 'solo', label: 'Solo' },
  { key: 'rush', label: 'Rush' },
  { key: 'union', label: 'Union' },
]

export const parseView = (value: unknown): RaidViewKey | null =>
  RAID_VIEWS.find((v) => v.key === value)?.key ?? null

const STORAGE_KEY = 'shiniri.raidView'
const FIRST_VISIT: RaidViewKey = 'union'

// localStorage itself can throw on access (blocked site data), so it is resolved inside the try.
export function readLastView(storage?: Pick<Storage, 'getItem'>): RaidViewKey {
  try {
    return parseView((storage ?? localStorage).getItem(STORAGE_KEY)) ?? FIRST_VISIT
  } catch {
    return FIRST_VISIT
  }
}

export function rememberView(key: RaidViewKey, storage?: Pick<Storage, 'setItem'>): void {
  try {
    ;(storage ?? localStorage).setItem(STORAGE_KEY, key)
  } catch {
    // Storage blocked: the page still works, it just forgets the choice.
  }
}
