import { SOLO_RAID_MAX_PLACE } from '@/config/limits'
import { asText } from '@/services/anomaly/anomalyRows'
import type { Cell } from '@/types/sheet'
import type { RankMode, RaidEntry } from '@/types/soloRaid'

// The highest season in column A (row 1 is the header) + 1. Null when the last filled cell isn't a number,
// so the form stays hidden instead of the app guessing.
export function nextSeason(colA: string[]): number | null {
  let i = colA.length - 1
  while (i >= 1 && !colA[i].trim()) i--
  if (i < 1) return 1
  if (!Number.isInteger(Number(colA[i].trim()))) return null
  // The highest season, not the last row's, so a tab sorted by hand can't reopen a logged season.
  return (
    Math.max(
      ...colA
        .slice(1)
        .map((c) => Number(c.trim()))
        .filter(Number.isInteger),
    ) + 1
  )
}

// Distinct bosses from column C, most recent first, for the boss field's suggestions.
export const pastBosses = (colC: string[]): string[] => [
  ...new Set(
    colC
      .slice(1)
      .map((b) => b.trim())
      .filter(Boolean)
      .reverse(),
  ),
]

// A logged season as the sheet shows it, for the read-only record. Shown, never parsed.
export type SoloRecord = {
  season: number
  date: string
  boss: string
  weakness: string
  damage: string
  rank: string
  notes: string
}

// Rows of SoloRaid A:G (formatted, header first) with a whole-number season, oldest first.
export const toRecords = (rows: string[][]): SoloRecord[] =>
  rows
    .slice(1)
    .map((r) => r.map((c) => String(c ?? '').trim()))
    .filter((r) => /^\d+$/.test(r[0] ?? ''))
    .map(([season, date = '', boss = '', weakness = '', damage = '', rank = '', notes = '']) => ({
      season: Number(season),
      date,
      boss,
      weakness,
      damage,
      rank,
      notes,
    }))
    .sort((a, b) => a.season - b.season)

const damageOf = (r: SoloRecord) => Number(r.damage.replace(/\D/g, ''))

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
  if (!prev || !damageOf(shown) || !damageOf(prev)) return null
  return { diff: damageOf(shown) - damageOf(prev), against: prev.season }
}

// Damage is typed with whatever thousands separator the phone keyboard offers. Only one separator
// splitting whole groups of three counts, so a slip like 12.5 is refused instead of saved as 125.
export function parseDamage(s: string): number | null {
  const v = s.trim()
  if (!/^\d+$/.test(v) && !/^\d{1,3}([,. _])\d{3}(\1\d{3})*$/.test(v)) return null
  const n = Number(v.replace(/\D/g, ''))
  return n > 0 && Number.isSafeInteger(n) ? n : null
}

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
export function parseRank(cell: unknown): { pct: number; place?: number } | null {
  if (typeof cell === 'number') return { pct: Math.round(cell * 10_000) / 100 }
  const text = String(cell ?? '').trim()
  const place = text.match(/^#(\d+)$/)?.[1]
  if (place) return { pct: 0, place: Number(place) }
  const pct = text.match(/^(\d+(?:\.\d+)?)%$/)?.[1]
  return pct ? { pct: Number(pct) } : null
}

// Frame cutoffs in top %: within 3% earns a tier 3 frame, within 10% tier 2, anything else tier 1.
export const FRAME_CUTOFFS = [3, 10] as const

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
