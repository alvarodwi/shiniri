import { ANOMALY_TAB, GEAR_TAB, PROFILE_TAB } from '@/config/sheets'
import { blank, datedRows, num, period, snapshots } from '@/services/recap/period'
import type { Snapshot } from '@/services/recap/period'
import type { Columns, Fact } from '@/services/stats/facts'
import { formatCount, formatSigned, formatSignedShort } from '@/services/stats/format'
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

// One line: `value` is where it stands now (null for a count), `change` what the column's span did,
// `unit` a word set small beside the figure so it never shrinks it.
export type RecapRow = { label: string; value: string | null; change: string; unit?: string }
export type RecapSection = { title: string; rows: RecapRow[] } // no rows = "No change"
export type RecapColumn = {
  title: string // "Week" or "Month"
  span: string // "3 to 10 Dec", or "since 19 Nov" when no snapshot is old enough
  floors: number // the headline: floors climbed across all five towers
  synchro: number // synchro levels gained, written beside it
  sections: RecapSection[]
}
export type Recap = { asOf: string; columns: RecapColumn[] } | null // null = fewer than two snapshots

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

const level = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [num(from[key]), num(to[key])]
  return a === null || b === null || a === b
    ? []
    : [{ label, value: formatCount(b), change: formatSignedShort(b - a) }]
}

const stage = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [from[key], to[key]]
  return blank(a) || blank(b) || String(a) === String(b)
    ? []
    : [{ label, value: null, change: `${a} → ${b}` }]
}

const resource = (label: string, key: string, from: Snapshot, to: Snapshot): RecapRow[] => {
  const [a, b] = [num(from[key]), num(to[key])]
  return a === null || b === null || a === b
    ? []
    : [{ label, value: formatCount(b), change: formatSignedShort(b - a), unit: 'net' }]
}

function column(title: string, days: number, list: Snapshot[], cols: Columns): RecapColumn {
  const { base, latest, span, inSpan } = period(list, days)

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
          level(label, key, a, b).map((r) => ({ ...r, unit: 'floors' })),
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
  // A blank end on either side adds nothing, as on the rows.
  const gained = (key: string) => {
    const [a, b] = [num(base[key]), num(latest[key])]
    return a === null || b === null ? 0 : b - a
  }
  return {
    title,
    span,
    floors: TOWERS.reduce((n, [, key]) => n + gained(key), 0),
    synchro: gained('synchroLevel'),
    sections,
  }
}

// Week and Month, both anchored on the latest Profile snapshot (never on today).
export function recap(cols: Columns): Recap {
  const list = snapshots(cols.Profile, SNAPSHOT_COLUMNS)
  if (list.length < 2) return null
  return {
    asOf: list[list.length - 1].day,
    columns: [column('Week', 7, list, cols), column('Month', 30, list, cols)],
  }
}
