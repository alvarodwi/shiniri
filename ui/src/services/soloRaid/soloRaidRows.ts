import { SOLO_RAID_MAX_PLACE } from '@/config/limits'
import { SOLO_RAID_TAB } from '@/config/sheets'
import { asText } from '@/services/anomaly/anomalyRows'
import { rowsOf, text, type Table, type TabRead } from '@/services/sheets/tabReader'
import { cellGameDay } from '@/services/stats/rules'
import type { Cell, ReadCell } from '@/types/sheet'
import type { RankMode, RaidEntry } from '@/types/soloRaid'

// The highest season + 1. Null when the last filled season cell isn't a number, so the form stays
// hidden instead of the app guessing.
export function nextSeason(t: Table | undefined): number | null {
  const seasons = rowsOf(t)
    .map((r) => r.text('season'))
    .filter(Boolean)
  if (!seasons.length) return 1
  if (!Number.isInteger(Number(seasons.at(-1)))) return null
  // The highest season, not the last row's, so a tab sorted by hand can't reopen a logged season.
  return Math.max(...seasons.map(Number).filter(Number.isInteger)) + 1
}

// Distinct bosses, most recent first, for the boss field's suggestions.
export const pastBosses = (t: Table | undefined): string[] => [
  ...new Set(
    rowsOf(t)
      .map((r) => r.text('boss'))
      .filter(Boolean)
      .reverse(),
  ),
]

export type Rank = { pct: number; place?: number }

// A logged season for the read-only record and Raid Rush. `month` is YYYY-MM, null when column B
// isn't a date. Damage and rank are parsed once here; null when blank or unreadable.
export type SoloRecord = {
  season: number
  month: string | null
  boss: string
  weakness: string
  damage: number | null
  rank: Rank | null
  notes: string
}

export const SOLO_RAID_READ: TabRead = { tab: SOLO_RAID_TAB, columns: [...SOLO_RAID_TAB.headers] }

// Rows with a whole-number season, oldest first.
export const toRecords = (t: Table | undefined): SoloRecord[] =>
  rowsOf(t)
    .filter((r) => /^\d+$/.test(r.text('season')))
    .map((r) => ({
      season: Number(r.text('season')),
      month: cellGameDay(r.cell('month'))?.slice(0, 7) ?? null,
      boss: r.text('boss'),
      weakness: r.text('weakness'),
      damage: damageCell(r.cell('damage')),
      rank: parseRank(r.cell('rank')),
      notes: r.text('notes'),
    }))
    .sort((a, b) => a.season - b.season)

// The shown season's damage against the latest earlier season with the same weakness, since bosses
// rotate by weakness. Null without a weakness, an earlier match, or both damages.
export function damageDelta(
  records: SoloRecord[],
  season: number,
): { diff: number; against: number } | null {
  const shown = records.find((r) => r.season === season)
  if (!shown?.weakness) return null
  const prev = records
    .filter((r) => r.season < season && r.weakness === shown.weakness)
    .reduce<SoloRecord | null>((a, r) => (!a || r.season > a.season ? r : a), null)
  if (!prev || shown.damage === null || prev.damage === null) return null
  return { diff: shown.damage - prev.damage, against: prev.season }
}

// Damage is typed with whatever thousands separator the phone keyboard offers. Only one separator
// splitting whole groups of three counts, so a slip like 12.5 is refused instead of saved as 125.
export function parseDamage(s: string): number | null {
  const v = s.trim()
  if (!/^\d+$/.test(v) && !/^\d{1,3}([,. _])\d{3}(\1\d{3})*$/.test(v)) return null
  const n = Number(v.replace(/\D/g, ''))
  return n > 0 && Number.isSafeInteger(n) ? n : null
}

// A logged damage cell: a number above zero as is, hand-typed text through parseDamage, else null.
export const damageCell = (cell: ReadCell): number | null =>
  typeof cell === 'number' ? (cell > 0 ? cell : null) : parseDamage(text(cell))

// Text either way (leading '), so % and # ranks share one plain-text column.
export function rankText(mode: RankMode, s: string): string | null {
  const v = s.trim()
  if (mode === 'percent') {
    // Two decimals at most, never rounded; an Indonesian keyboard types the decimal as a comma.
    if (!/^\d+([.,]\d{1,2})?$/.test(v)) return null
    const x = Number(v.replace(',', '.'))
    return x > 0 && x <= 100 ? `'${x.toFixed(2)}%` : null
  }
  if (!/^\d+$/.test(v)) return null
  const n = Number(v)
  return n >= 1 && n <= SOLO_RAID_MAX_PLACE ? `'#${n}` : null
}

// `pct` is the top percentage; a placement counts as 0 and keeps its number in `place`. Takes "x%"
// and "#n" text, and a percent-formatted cell, which reads as a fraction.
export function parseRank(cell: ReadCell): Rank | null {
  if (typeof cell === 'number') return { pct: Math.round(cell * 10_000) / 100 }
  const text = String(cell ?? '').trim()
  const place = text.match(/^#(\d+)$/)?.[1]
  if (place) return { pct: 0, place: Number(place) }
  const pct = text.match(/^(\d+(?:\.\d+)?)%$/)?.[1]
  return pct ? { pct: Number(pct) } : null
}

// Frame cutoffs in top %: within 3% earns a tier 3 frame, within 10% tier 2, anything else tier 1.
export const FRAME_CUTOFFS = [3, 10] as const

// 1, 2 or 3 by FRAME_CUTOFFS; any placement is tier 3.
export const frameTier = ({ pct, place }: Rank) =>
  place !== undefined ? 3 : 3 - FRAME_CUTOFFS.filter((cut) => pct > cut).length

// Higher is better; every placement beats every percentage.
export const rankScore = ({ pct, place }: Rank) => (place === undefined ? -pct : 1e6 - place)

export const showRank = ({ pct, place }: Rank) =>
  place === undefined ? `${pct.toFixed(2)}%` : `#${place}`

// Columns A-G of SoloRaid, or null while any required part is missing or invalid. The rank is
// known only after the season ends, so an empty one writes blank and the owner fills it by hand.
export function toRow(e: RaidEntry): Cell[] | null {
  const damage = parseDamage(e.damage)
  const rank = e.rank.trim() ? rankText(e.rankMode, e.rank) : ''
  const boss = e.boss.trim()
  const { season, date, weakness } = e
  if (season === null || !Number.isInteger(season) || season <= 0) return null
  if (!date || !boss || !weakness || damage === null || rank === null) return null
  return [season, date, asText(boss), weakness, damage, rank, asText(e.comments.trim())]
}
