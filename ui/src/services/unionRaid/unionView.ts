import { UNION_RAID_TAB, UNION_SEASON_TAB } from '@/config/sheets'
import { toProperty, weakTo } from '@/services/bosses/bosses'
import type { Property } from '@/services/bosses/bosses'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTabs, rowsOf, type Row, type Table } from '@/services/sheets/tabReader'
import { cellGameDay, sum } from '@/services/stats/rules'
import { ME } from '@/services/stats/unionRaidFacts'

// Read-only view of UnionRaid and UnionSeason; the cli writes both, once per locked season. Nothing is
// cached here; the store keeps the one read.

export type Mode = 'hard' | 'normal'
export type UnionHit = {
  season: number
  day: number
  mode: string
  level: number
  step: number
  boss: string
  property: Property | null
  weakness: string
  memberId: string
  nickname: string
  damage: number
  final: boolean
  squad: string[]
}
export type SeasonRow = {
  season: number
  start: string | null
  end: string | null
  mode: string
  level: number | null
  bossesDown: number | null
  hpLeft: number | null
  damageDealt: number | null
}

// A row with no season or no mode is skipped; blanks never crash.
export function toHits(t: Table | undefined): UnionHit[] {
  return rowsOf(t)
    .map((row) => row.text)
    .flatMap((get) => {
      if (!get('season') || !get('mode')) return []
      const nickname = get('nickname')
      return [
        {
          season: Number(get('season')),
          day: Number(get('day')),
          mode: get('mode').toLowerCase(),
          level: Number(get('level')),
          step: Number(get('step')),
          boss: get('boss'),
          property: toProperty(get('bossElement')),
          weakness: weakTo(get('bossElement')),
          memberId: get('memberId') || nickname,
          nickname,
          damage: Number(get('damage')) || 0,
          final: get('finalHit').toUpperCase() === 'TRUE',
          squad: ['slot1', 'slot2', 'slot3', 'slot4', 'slot5'].map(get).filter(Boolean),
        },
      ]
    })
    .sort((a, b) => a.season - b.season || a.day - b.day)
}

export function toSeasons(t: Table | undefined): SeasonRow[] {
  const raw = (r: Row, name: string) => r.cell(name)
  const num = (r: Row, name: string) => {
    const v = r.text(name)
    return v ? Number(v) : null
  }
  return rowsOf(t)
    .flatMap((r) => {
      const season = num(r, 'season')
      if (season === null) return []
      return [
        {
          season,
          start: cellGameDay(raw(r, 'startDate')),
          end: cellGameDay(raw(r, 'endDate')),
          mode: String(raw(r, 'mode') ?? '')
            .trim()
            .toLowerCase(),
          level: num(r, 'level'),
          bossesDown: num(r, 'bossesDown'),
          hpLeft: num(r, 'hpLeft'),
          damageDealt: num(r, 'damageDealt'),
        },
      ]
    })
    .sort((a, b) => a.season - b.season)
}

export async function readUnionRaid(api: SheetsApi) {
  const cols = await readTabs(
    api,
    [UNION_RAID_TAB, UNION_SEASON_TAB].map((tab) => ({ tab, columns: [...tab.headers] })),
  )
  return { hits: toHits(cols[UNION_RAID_TAB.tab]), seasons: toSeasons(cols[UNION_SEASON_TAB.tab]) }
}

export type MemberRow = {
  memberId: string
  nickname: string
  mine: boolean
  damage: number
  best: number
  hits: UnionHit[]
}
export type BossRow = {
  key: string
  level: number
  step: number
  boss: string
  property: Property | null
  weakness: string
  damage: number
  finalBy: string
  hits: UnionHit[] // biggest first
}

const inPick = (hits: UnionHit[], season: number, mode: Mode) =>
  hits.filter((h) => h.season === season && h.mode === mode)

// Biggest total first; a tie goes to the member whose first hit came first.
export function memberRows(all: UnionHit[], season: number, mode: Mode): MemberRow[] {
  const by = new Map<string, UnionHit[]>()
  for (const h of inPick(all, season, mode)) by.set(h.memberId, [...(by.get(h.memberId) ?? []), h])
  return [...by.values()]
    .map((hits) => ({
      memberId: hits[0].memberId,
      nickname: hits[0].nickname,
      mine: hits[0].nickname === ME,
      damage: sum(hits, (h) => h.damage),
      best: Math.max(...hits.map((h) => h.damage)),
      hits,
    }))
    .sort((a, b) => b.damage - a.damage)
}

// Hard: level then step. Normal: the order the bosses were first hit.
export function bossRows(all: UnionHit[], season: number, mode: Mode): BossRow[] {
  const by = new Map<string, UnionHit[]>()
  for (const h of inPick(all, season, mode)) {
    const key = `${h.level}|${h.step}|${h.boss}`
    by.set(key, [...(by.get(key) ?? []), h])
  }
  const rows = [...by].map(([key, hits]) => ({
    key,
    level: hits[0].level,
    step: hits[0].step,
    boss: hits[0].boss,
    property: hits[0].property,
    weakness: hits[0].weakness,
    damage: sum(hits, (h) => h.damage),
    finalBy: hits.find((h) => h.final)?.nickname ?? '',
    hits: [...hits].sort((a, b) => b.damage - a.damage),
  }))
  return mode === 'hard' ? rows.sort((a, b) => a.level - b.level || a.step - b.step) : rows
}
