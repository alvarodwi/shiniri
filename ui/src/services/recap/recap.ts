import { ANOMALY_TAB, GEAR_TAB, PROFILE_TAB } from '@/config/sheets'
import type { Columns, Fact } from '@/services/stats/facts'
import { formatCount, formatDate, formatSigned } from '@/services/stats/format'
import { addDays, cellGameDay } from '@/services/stats/rules'
import { ANOMALY_SOURCE, GEAR_SOURCES } from '@/types/gear'

// What the Recap page reads, in the shape the Facts loader takes.
const SNAPSHOT_COLUMNS = [
  'date',
  'level',
  'synchroLevel',
  'easyCampaign',
  'normalCampaign',
  'hardCampaign',
  'tribeTower',
  'elysionTower',
  'missilisTower',
  'tetraTower',
  'pilgrimTower',
  'recyclePersonal',
  'recycleAttacker',
  'recycleDefender',
  'recycleSupporter',
  'recycleElysion',
  'recycleMissilis',
  'recycleTetra',
  'recyclePilgrim',
  'recycleAbnormal',
  'outpostLevel',
  'credits',
  'battleData',
  'coreDust',
]
export const RECAP_READS: Fact['reads'] = [
  { tab: PROFILE_TAB, columns: SNAPSHOT_COLUMNS },
  { tab: ANOMALY_TAB, columns: ['date', 'modules'] },
  { tab: GEAR_TAB, columns: ['date', 'source'] },
]

// One line: `value` is where it stands now (null for a count), `change` what the column's span did.
export type RecapRow = { label: string; value: string | null; change: string }
export type RecapSection = { title: string; rows: RecapRow[] } // no rows = "No change"
export type RecapColumn = {
  title: string // "Week" or "Month"
  span: string // "3 to 10 Dec", or "since 19 Nov" when no snapshot is old enough
  sections: RecapSection[]
}
export type Recap = { asOf: string; columns: RecapColumn[] } | null // null = fewer than two snapshots

type Snapshot = Record<string, unknown> & { day: string }

const blank = (cell: unknown) => cell === '' || cell === null || cell === undefined
const num = (cell: unknown) => (blank(cell) || Number.isNaN(Number(cell)) ? null : Number(cell))

const STAGES = [
  ['Easy campaign', 'easyCampaign'],
  ['Normal campaign', 'normalCampaign'],
  ['Hard campaign', 'hardCampaign'],
] as const
const TOWERS = [
  ['Tribe tower', 'tribeTower'],
  ['Elysion tower', 'elysionTower'],
  ['Missilis tower', 'missilisTower'],
  ['Tetra tower', 'tetraTower'],
  ['Pilgrim tower', 'pilgrimTower'],
] as const
const RECYCLE = [
  ['Personal', 'recyclePersonal'],
  ['Attacker', 'recycleAttacker'],
  ['Defender', 'recycleDefender'],
  ['Supporter', 'recycleSupporter'],
  ['Elysion', 'recycleElysion'],
  ['Missilis', 'recycleMissilis'],
  ['Tetra', 'recycleTetra'],
  ['Pilgrim', 'recyclePilgrim'],
  ['Abnormal', 'recycleAbnormal'],
] as const
const RESOURCES = [
  ['Credits', 'credits'],
  ['Battle data', 'battleData'],
  ['Core dust', 'coreDust'],
] as const

// Dated rows of one tab, as [game day, row index] for every row with a readable date.
const datedRows = (cols: Record<string, unknown[]> | undefined) =>
  (cols?.date ?? []).flatMap((cell, i) => {
    const day = cellGameDay(cell)
    return day ? [{ day, i }] : []
  })

// The latest snapshot of each game day, oldest first.
function snapshots(cols: Record<string, unknown[]> | undefined): Snapshot[] {
  const byDay = new Map<string, Snapshot>()
  for (const { day, i } of datedRows(cols))
    byDay.set(day, {
      day,
      ...Object.fromEntries(SNAPSHOT_COLUMNS.map((c) => [c, cols![c][i]])),
    })
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
}

// "3 to 10 Dec"; "28 Nov 2026 to 5 Dec 2026" across months (formatDate carries the year).
function spanText(from: string, to: string) {
  const [a, b] = [formatDate(from), formatDate(to)]
  if (from.slice(0, 7) === to.slice(0, 7)) return `${a.split(' ')[0]} to ${b}`
  return `${a} to ${b}`
}

const level = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [num(from[key]), num(to[key])]
  return a === null || b === null || a === b
    ? []
    : [{ label, value: formatCount(b), change: formatSigned(b - a) }]
}

const stage = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [from[key], to[key]]
  return blank(a) || blank(b) || String(a) === String(b)
    ? []
    : [{ label, value: String(b), change: `${a} → ${b}` }]
}

const resource = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [num(from[key]), num(to[key])]
  return a === null || b === null || a === b
    ? []
    : [{ label, value: formatCount(b), change: `${formatSigned(b - a)} net` }]
}

function column(title: string, days: number, list: Snapshot[], cols: Columns): RecapColumn {
  const latest = list[list.length - 1]
  const cutoff = addDays(latest.day, -days)
  const older = list.filter((s) => s.day <= cutoff)
  const base = older.length ? older[older.length - 1] : list[0]
  const inSpan = (day: string) => day > base.day && day <= latest.day

  const modules = datedRows(cols.Anomaly)
    .filter((r) => inSpan(r.day))
    .reduce((n, r) => n + (num(cols.Anomaly.modules[r.i]) ?? 0), 0)
  const gearBySource = new Map<unknown, number>()
  for (const r of datedRows(cols.Gear))
    if (inSpan(r.day))
      gearBySource.set(cols.Gear.source[r.i], (gearBySource.get(cols.Gear.source[r.i]) ?? 0) + 1)

  const each = <T extends readonly [string, string]>(
    rows: readonly T[],
    row: (label: string, key: string, from: Snapshot, to: Snapshot) => RecapRow[],
  ) => rows.flatMap(([label, key]) => row(label, key, base, latest))
  const sections: RecapSection[] = [
    {
      title: 'Account',
      rows: [
        ...level('Account level', 'level', base, latest),
        ...level('Synchro level', 'synchroLevel', base, latest),
      ],
    },
    {
      title: 'Stages',
      rows: [
        ...each(STAGES, stage),
        ...each(TOWERS, (label, key, a, b) =>
          level(label, key, a, b).map((r) => ({ ...r, change: `${r.change} floors` })),
        ),
      ],
    },
    {
      title: 'Recycle room and outpost',
      rows: [
        ...each(RECYCLE, (label, key, a, b) => level(`Recycle ${label}`, key, a, b)),
        ...level('Outpost level', 'outpostLevel', base, latest),
      ],
    },
    { title: 'Resources', rows: each(RESOURCES, resource) },
    {
      title: 'Gear and modules',
      rows: [
        ...(modules ? [{ label: 'Modules', value: null, change: formatSigned(modules) }] : []),
        ...[...Object.values(GEAR_SOURCES), ANOMALY_SOURCE].flatMap((source) =>
          gearBySource.get(source)
            ? [{ label: source, value: null, change: formatSigned(gearBySource.get(source)!) }]
            : [],
        ),
      ],
    },
  ]
  return {
    title,
    span: older.length ? spanText(base.day, latest.day) : `since ${formatDate(base.day)}`,
    sections,
  }
}

// Week and Month, both anchored on the latest Profile snapshot (never on today).
export function recap(cols: Columns): Recap {
  const list = snapshots(cols.Profile)
  if (list.length < 2) return null
  return {
    asOf: list[list.length - 1].day,
    columns: [column('Week', 7, list, cols), column('Month', 30, list, cols)],
  }
}
