import { UNION_RAID_TAB, UNION_SEASON_TAB } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import { toProperty, weakTo } from '@/services/bosses/bosses'
import type { Property } from '@/services/bosses/bosses'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { checkHeaders, columnLetter } from '@/services/sheets/tabWriter'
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

const col = (tab: TabSpec, name: string) => tab.headers.indexOf(name)

// Data rows only. A row with no season or no mode is skipped; blanks never crash.
export function toHits(rows: unknown[][]): UnionHit[] {
  const get = (r: unknown[], name: string) => String(r[col(UNION_RAID_TAB, name)] ?? '').trim()
  return rows
    .flatMap((r) => {
      if (!get(r, 'season') || !get(r, 'mode')) return []
      const nickname = get(r, 'nickname')
      return [
        {
          season: Number(get(r, 'season')),
          day: Number(get(r, 'day')),
          mode: get(r, 'mode').toLowerCase(),
          level: Number(get(r, 'level')),
          step: Number(get(r, 'step')),
          boss: get(r, 'boss'),
          property: toProperty(get(r, 'bossElement')),
          weakness: weakTo(get(r, 'bossElement')),
          memberId: get(r, 'memberId') || nickname,
          nickname,
          damage: Number(get(r, 'damage')) || 0,
          final: get(r, 'finalHit').toUpperCase() === 'TRUE',
          squad: ['slot1', 'slot2', 'slot3', 'slot4', 'slot5']
            .map((s) => get(r, s))
            .filter(Boolean),
        },
      ]
    })
    .sort((a, b) => a.season - b.season || a.day - b.day)
}

export function toSeasons(rows: unknown[][]): SeasonRow[] {
  const raw = (r: unknown[], name: string) => r[col(UNION_SEASON_TAB, name)]
  const num = (r: unknown[], name: string) => {
    const v = String(raw(r, name) ?? '').trim()
    return v ? Number(v) : null
  }
  return rows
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

async function readRows(api: SheetsApi, tab: TabSpec) {
  const last = columnLetter(tab.headers.length)
  const [header = [], ...rows] = await api.getValues(
    tab.spreadsheetId,
    `'${tab.tab.replace(/'/g, "''")}'!A1:${last}`,
    'UNFORMATTED_VALUE',
  )
  checkHeaders(tab, header.map(String))
  return rows
}

export async function readUnionRaid(api: SheetsApi) {
  const [raid, season] = await Promise.all([
    readRows(api, UNION_RAID_TAB),
    readRows(api, UNION_SEASON_TAB),
  ])
  return { hits: toHits(raid), seasons: toSeasons(season) }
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
