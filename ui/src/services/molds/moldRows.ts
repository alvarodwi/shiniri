import { MOLD_TAB, PROFILE_TAB } from '@/config/sheets'
import { asText } from '@/services/anomaly/anomalyRows'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { datedRows, type Table, type TabRead } from '@/services/sheets/tabReader'
import { MOLD_TYPES } from '@/types/molds'
import type { MoldsEntry, MoldType } from '@/types/molds'
import type { Cell } from '@/types/sheet'

const MAKERS = ['missilis', 'elysion', 'tetra']

export const isPerfect = (t: MoldType): boolean => t.includes('Perfect')

// The SSR chance of one open, in percent. Typed so a new mold type can't be left out.
export const ODDS: Record<MoldType, number> = {
  'Purple Mold': 21,
  'HQ Mold': 61,
  'Yellow Mold': 61, // retired, same odds as HQ
  'Pilgrim Mold': 50,
  'Elysion Mold': 50,
  'Missilis Mold': 50,
  'Tetra Mold': 50,
  'HQ Perfect Mold': 100,
  'Pilgrim Perfect Mold': 100,
  'Elysion Perfect Mold': 100,
  'Missilis Perfect Mold': 100,
  'Tetra Perfect Mold': 100,
}

// Every HQ Mold bust gives 12 HQ Perfect shards; one HQ Perfect Mold costs 50.
export const SHARDS_PER_BUST = 12
export const SHARDS_PER_PERFECT = 50
export const hqShards = (busts: number, perfectsOpened: number): number =>
  busts * SHARDS_PER_BUST - perfectsOpened * SHARDS_PER_PERFECT

// The shard count read in game. The Mold log alone can't reproduce it (it ends 22 shards off even
// allowing whole-mold gifts), so the balance starts here. Rows dated on or after `date` count: none
// were logged that day before the reading. Recalibrate by reading the game again and editing this.
export const HQ_SHARDS_AT = { date: '2026-12-02', shards: 2 }

// Shards held: the calibration plus HQ busts in and HQ Perfect opens out since it.
// `upTo` (YYYY-MM-DD, inclusive) reads the balance as of that day; callers pass none before the calibration.
export function hqShardsOf(mold: Table | undefined, upTo = '9999-12-31'): number {
  let busts = 0
  let perfects = 0
  for (const r of datedRows(mold)) {
    if (r.day < HQ_SHARDS_AT.date || r.day > upTo) continue
    const type = r.text('moldType')
    const opens = r.num('pulls') ?? 0
    if (type === 'HQ Mold') busts += opens - (r.num('totalSsr') ?? 0)
    else if (type === 'HQ Perfect Mold') perfects += opens
  }
  return HQ_SHARDS_AT.shards + hqShards(busts, perfects)
}

// Tower shards: every floor climbed gives 1 shard of the tower's manufacturer mold, 5 on a floor
// divisible by 5; a Perfect mold gets 5 on every 20th floor (every 30th in the Pilgrim tower).
// 50 shards make one mold, normal or Perfect, so opening one costs 50 of its own kind.
export const TOWER_FAMILIES = ['Elysion', 'Missilis', 'Tetra', 'Pilgrim'] as const
export type TowerShardKey = `${(typeof TOWER_FAMILIES)[number]}${' Perfect' | ''} Mold`

// Shard counts read in game at the end of `date`; the floors and opens after it are added.
// Recalibrate by reading the game again and editing this.
export const TOWER_SHARDS_AT: { date: string; shards: Record<TowerShardKey, number> } = {
  date: '2026-12-02',
  shards: {
    'Pilgrim Mold': 149,
    'Elysion Mold': 104,
    'Missilis Mold': 104,
    'Tetra Mold': 104,
    'Pilgrim Perfect Mold': 20,
    'Elysion Perfect Mold': 10,
    'Missilis Perfect Mold': 10,
    'Tetra Perfect Mold': 10,
  },
}

// What hqShardsOf and towerShardsOf read.
export const TOWER_COLUMNS = TOWER_FAMILIES.map((f) => `${f.toLowerCase()}Tower`)
export const SHARD_READS: TabRead[] = [
  { tab: MOLD_TAB, columns: ['date', 'moldType', 'pulls', 'totalSsr'] },
  { tab: PROFILE_TAB, columns: ['date', ...TOWER_COLUMNS] },
]

export const isTowerShardKey = (t: string): t is TowerShardKey => t in TOWER_SHARDS_AT.shards

// Shards for floors from+1 … to.
export function towerGain(family: string, perfect: boolean, from: number, to: number): number {
  const every = family === 'Pilgrim' ? 30 : 20
  let n = 0
  for (let f = from + 1; f <= to; f++) {
    if (perfect) n += f % every === 0 ? 5 : 0
    else n += f % 5 === 0 ? 5 : 1
  }
  return n
}

// Shards held per tower mold: the calibration, plus floors climbed between the Profile row at the
// calibration date and the newest one, minus 50 per mold opened in Mold rows after that date.
// A mold whose tower has no floor to start from is left out; null when none has one. `upTo` (inclusive) reads the balance as of that day;
// callers pass none before the calibration.
export function towerShardsOf(
  mold: Table | undefined,
  profile: Table | undefined,
  upTo = '9999-12-31',
): Partial<Record<TowerShardKey, number>> | null {
  const days = datedRows(profile)
  const molds = datedRows(mold)
  const out: Partial<Record<TowerShardKey, number>> = {}
  for (const key of Object.keys(TOWER_SHARDS_AT.shards) as TowerShardKey[]) {
    const family = key.split(' ')[0]
    const perfect = key.includes('Perfect')
    const col = `${family.toLowerCase()}Tower`
    const floors = days.flatMap((r) =>
      /^\d+$/.test(r.text(col)) ? [{ day: r.day, floor: Number(r.text(col)) }] : [],
    )
    const base = floors.filter((f) => f.day <= TOWER_SHARDS_AT.date).at(-1)
    const now = floors.filter((f) => f.day <= upTo).at(-1)
    if (!base || !now) continue
    let opened = 0
    for (const r of molds)
      if (r.day > TOWER_SHARDS_AT.date && r.day <= upTo && r.text('moldType') === key)
        opened += r.num('pulls') ?? 0
    out[key] =
      TOWER_SHARDS_AT.shards[key] +
      towerGain(family, perfect, base.floor, now.floor) -
      opened * SHARDS_PER_PERFECT
  }
  return Object.keys(out).length ? out : null
}

// What the picker offers. Yellow Mold is retired: it stays in MOLD_TYPES for old rows and stats, but
// is no longer pickable.
export const MOLD_MAKERS = ['Elysion', 'Missilis', 'Tetra', 'Pilgrim'] as const // gear picker order
export const MOLD_OTHERS = ['Purple', 'HQ'] as const
export const MOLD_FAMILIES = [...MOLD_OTHERS, ...MOLD_MAKERS] as const

// The sheet string for a family and variant, or null when that mold doesn't exist (Purple Perfect).
export function moldType(family: string, perfect: boolean): MoldType | null {
  const t = `${family}${perfect ? ' Perfect' : ''} Mold`
  return (MOLD_TYPES as readonly string[]).includes(t) ? (t as MoldType) : null
}

export const moldFamily = (t: MoldType): string => t.replace(' Perfect', '').replace(' Mold', '')

// The SSRs a mold can give, never a limited one: every overspec one for Pilgrim, one manufacturer's
// non-overspec for the other manufacturer molds, else the mixed pool.
export function moldPool(nikkes: Nikke[], t: MoldType): Nikke[] {
  const maker = t.split(' ')[0].toLowerCase()
  if (maker === 'pilgrim') {
    return ssrPool(nikkes, { overspec: true, limited: false }).filter((n) => n.overspec)
  }
  const plain = ssrPool(nikkes, { overspec: false, limited: false })
  if (!MAKERS.includes(maker)) return plain
  return plain.filter((n) => n.manufacturer.toLowerCase() === maker)
}

// Columns A-F of Mold, or null while a field is missing or invalid. ssr is the number of names, so
// it can never disagree with result.
export function toRow(e: MoldsEntry): Cell[] | null {
  const amount = e.amount.trim()
  if (!e.date || !e.moldType || !/^\d+$/.test(amount)) return null
  const n = Number(amount)
  if (n < 1 || e.names.length > n) return null
  if (isPerfect(e.moldType) && e.names.length !== n) return null
  return [e.date, e.moldType, n, e.names.length, asText(e.names.join(', ')), asText(e.notes.trim())]
}
