import {
  ALL_PULLS_TAB,
  EVENT_TAB,
  EXCHANGE_TAB,
  EXTRA_TAB,
  MOLD_TAB,
  ORDINARY_TAB,
  PROFILE_TAB,
  SOCIAL_TAB,
  SPENDING_TAB,
} from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { Costume } from '@/services/costume/costumeDatabase'
import { SPARK } from '@/services/mileage/mileage'
import {
  SHARDS_PER_PERFECT,
  TOWER_FAMILIES,
  hqShardsOf,
  towerShardsOf,
} from '@/services/molds/moldRows'
import { period, snapshots } from '@/services/recap/period'
import type { Snapshot } from '@/services/recap/period'
import type { RecapColumn, RecapRow, RecapSection } from '@/services/recap/recap'
import { datedRows, num } from '@/services/sheets/tabReader'
import type { Columns, Fact } from '@/services/stats/facts'
import { formatCount, formatMoney, formatSigned, formatSignedShort } from '@/services/stats/format'

// The recap label of a mold type's shard balance: "HQ shards" (HQ Perfect only), "Elysion Perfect shards".
export const shardLabel = (type: string) =>
  type === 'HQ Perfect Mold' ? 'HQ shards' : `${type.replace(' Mold', '')} shards`
// The Molds opened row of a mold type: "HQ Molds opened".
export const openedLabel = (type: string) => `${type.replace(/Mold$/, 'Molds')} opened`
// Opening one of these costs SHARDS_PER_PERFECT of its own shards (a normal HQ open gives shards instead).
const spendsShards = (type: string) =>
  type === 'HQ Perfect Mold' ||
  TOWER_FAMILIES.some((f) => type === `${f} Mold` || type === `${f} Perfect Mold`)

// Journal-recap shapes and period logic are shared; this file only adds the gacha sections.

const PROFILE_COLUMNS = [
  'paidGems',
  'freeGems',
  'recruitVouchers',
  'advRecruitVouchers',
  'silverMileage',
  'goldMileage',
  'elysionTower',
  'missilisTower',
  'tetraTower',
  'pilgrimTower',
]

export const GACHA_RECAP_READS: Fact['reads'] = [
  { tab: PROFILE_TAB, columns: ['date', ...PROFILE_COLUMNS] },
  { tab: SOCIAL_TAB, columns: ['date', 'pulls', 'totalSsr'] },
  { tab: EVENT_TAB, columns: ['date', 'gems', 'tickets', 'pulls', 'totalSsr'] },
  { tab: ORDINARY_TAB, columns: ['date', 'gems', 'tickets', 'pulls', 'totalSsr'] },
  { tab: MOLD_TAB, columns: ['date', 'moldType', 'pulls', 'totalSsr'] },
  { tab: EXCHANGE_TAB, columns: ['date', 'source'] },
  { tab: EXTRA_TAB, columns: ['date', 'source'] },
  { tab: ALL_PULLS_TAB, columns: ['date', 'nikke', 'copy'] },
  { tab: SPENDING_TAB, columns: ['date', 'packageName', 'type', 'priceIdr', 'priceUsd'] },
]

export type NikkeGot = { name: string; copies: number; isNew: boolean }
// `costume` is null when CostumeDatabase had no safe match (or could not be read): shown as text.
export type CostumeGot = { text: string; costume: Costume | null }
// `pulls` is the headline: recruit pulls (Social, Event, Ordinary) in the span.
export type GachaColumn = Omit<RecapColumn, 'floors'> & {
  pulls: number
  nikkes: NikkeGot[]
  costumes: CostumeGot[]
}
export type GachaRecap = { asOf: string; columns: GachaColumn[] } | null

// Each of these purchases gains its costume ("Costume Gacha" is a one-off buy despite the name).
const GAINED_TYPES = ['Costume', 'Costume Gacha', 'Event Pass', 'Mission Pass']
type Cols = Record<string, unknown[]> | undefined
const text = (c: unknown) => String(c ?? '').trim()
const sumOf = (cols: Cols, key: string, rows: { i: number }[]) =>
  rows.reduce((n, r) => n + (num(cols?.[key]?.[r.i]) ?? 0), 0)

// Net change of a value read at both ends; null while either end is blank, so a gap never reads as 0.
// `keep` shows a 0 change, so a spent row never stands without its balance.
const net = (label: string, from: number | null, to: number | null, keep = false): RecapRow[] =>
  from === null || to === null || (from === to && !keep)
    ? []
    : [{ label, value: formatCount(to), change: formatSignedShort(to - from) }]
// A balance followed by what was spent of it; the balance shows at 0 when something was spent.
const withSpent = (label: string, from: number | null, to: number | null, spent: number) => [
  ...net(label, from, to, spent > 0),
  ...(spent ? [{ label: `${label} spent`, value: null, change: formatSigned(-spent) }] : []),
]
// An event row: a plain count, the label says what happened.
const happened = (label: string, n: number): RecapRow => ({
  label,
  value: null,
  change: formatCount(n),
})

const add = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b)

// The sheet's packageName minus its type suffix: "Anis Costume Gacha" and "Anis Event Pass (March)".
export const nikkeOfPackage = (name: string) =>
  name.replace(/(\s+(Costume Gacha|Costume|Event Pass|Mission Pass)\b.*|,\s*Costume)$/, '').trim()

// Owned costume of this Nikke whose release is nearest on or before the purchase; priceUsd breaks a tie.
export function matchCostume(
  costumes: Costume[],
  nikke: string,
  day: string,
  usd: number | null,
): Costume | null {
  const own = costumes.filter((c) => c.owned && c.nikke === nikke)
  const before = own.filter((c) => c.releaseDate && c.releaseDate <= day)
  if (!before.length) return null
  const newest = before.reduce((m, c) => (c.releaseDate > m ? c.releaseDate : m), '')
  const top = before.filter((c) => c.releaseDate === newest)
  if (top.length === 1) return top[0]
  const near = (c: Costume) => Math.abs((c.priceUsd ?? Infinity) - (usd ?? Infinity))
  return [...top].sort((a, b) => near(a) - near(b))[0]
}

function column(
  title: string,
  days: number,
  list: Snapshot[],
  cols: Columns,
  costumes: Costume[] | null,
): GachaColumn {
  const { base, latest, span, inSpan } = period(list, days)
  const inRange = (cols_: Cols) => datedRows(cols_).filter((r) => inSpan(r.day))
  const [social, event, ordinary, mold, exchange, extra, allPulls] = [
    cols.Social,
    cols.Event,
    cols.Ordinary,
    cols.Mold,
    cols.Exchange,
    cols.Extra,
    cols.AllPulls,
  ].map(inRange)

  const gems = (s: Snapshot) => add(num(s.paidGems), num(s.freeGems))
  const profile = (label: string, key: string, spent: number) =>
    withSpent(label, num(base[key]), num(latest[key]), spent)
  // Event pulls use advanced recruit vouchers, Ordinary pulls plain ones.
  const gemsAndVouchers = [
    ...withSpent(
      'Gems',
      gems(base),
      gems(latest),
      sumOf(cols.Event, 'gems', event) + sumOf(cols.Ordinary, 'gems', ordinary),
    ),
    ...profile('Recruit vouchers', 'recruitVouchers', sumOf(cols.Ordinary, 'tickets', ordinary)),
    ...profile(
      'Advanced recruit vouchers',
      'advRecruitVouchers',
      sumOf(cols.Event, 'tickets', event),
    ),
  ]

  const exchanged = (source: string) =>
    exchange.filter((r) => text(cols.Exchange.source[r.i]) === source).length
  const mileage = [
    ...profile('Gold mileage', 'goldMileage', exchanged('Gold Mileage') * SPARK),
    ...profile('Silver mileage', 'silverMileage', exchanged('Silver Mileage') * SPARK),
  ]

  // hqShardsOf / towerShardsOf read whole tabs as rows, header first.
  const asRows = (tab: Cols, names: string[], days_: { day: string; i: number }[]) => [
    names,
    ...days_.map(({ day, i }) => names.map((n) => (n === 'date' ? day : tab?.[n]?.[i]))),
  ]
  const moldNames = ['date', 'moldType', 'pulls', 'totalSsr']
  const moldRows = asRows(cols.Mold, moldNames, datedRows(cols.Mold))
  const towerNames = ['date', 'elysionTower', 'missilisTower', 'tetraTower', 'pilgrimTower']
  const profileRows = [
    towerNames,
    ...list.map((s) => towerNames.map((n) => (n === 'date' ? s.day : s[n]))),
  ]
  const opened = new Map<string, number>()
  for (const r of mold) {
    const type = text(cols.Mold.moldType[r.i])
    opened.set(type, (opened.get(type) ?? 0) + (num(cols.Mold.pulls[r.i]) ?? 0))
  }
  const shardRow = (label: string, from: number | undefined, to: number | undefined) =>
    from === undefined || to === undefined ? [] : net(label, from, to)
  const towerFrom = towerShardsOf(moldRows, profileRows, base.day)
  const towerTo = towerShardsOf(moldRows, profileRows, latest.day)
  const moldsOpened = [...opened].filter(([, n]) => n).map(([t, n]) => happened(openedLabel(t), n))
  const shards = [
    ...shardRow('HQ shards', hqShardsOf(moldRows, base.day), hqShardsOf(moldRows, latest.day)),
    ...Object.keys(towerTo ?? {}).flatMap((k) =>
      shardRow(shardLabel(k), towerFrom?.[k as never], towerTo?.[k as never]),
    ),
    ...[...opened]
      .filter(([t, n]) => n && spendsShards(t))
      .map(([t, n]) => ({
        label: `${shardLabel(t)} spent`,
        value: null,
        change: formatSigned(-n * SHARDS_PER_PERFECT),
      })),
  ]

  // Shown whenever there were pulls, 0 SSRs included, so the rows add up to the headline.
  const ssr = (name: string, cols_: Cols, rows: { i: number }[], unit = 'pulls'): RecapRow[] => {
    const n = sumOf(cols_, 'pulls', rows)
    return n
      ? [happened(`SSR from ${name}, ${formatCount(n)} ${unit}`, sumOf(cols_, 'totalSsr', rows))]
      : []
  }
  // One row per source; Exchange and Extra write one row per copy.
  const copies = (tab: Cols, rows: { i: number }[]) => {
    const by = new Map<string, number>()
    for (const r of rows) {
      const source = text(tab?.source?.[r.i])
      if (source) by.set(source, (by.get(source) ?? 0) + 1)
    }
    return [...by].map(([source, n]) => happened(`Copies from ${source}`, n))
  }
  const recruitPulls = [cols.Social, cols.Event, cols.Ordinary].reduce(
    (n, tab, k) => n + sumOf(tab, 'pulls', [social, event, ordinary][k]),
    0,
  )
  const pulls = [
    ...ssr('Social', cols.Social, social),
    ...ssr('Event', cols.Event, event),
    ...ssr('Ordinary', cols.Ordinary, ordinary),
    ...ssr('molds', cols.Mold, mold, 'opened'),
    ...copies(cols.Exchange, exchange),
    ...copies(cols.Extra, extra),
  ]

  // Purchases fall on their own calendar day (WIB): plain dates, no game-day shift.
  const sp = cols.Spending
  const bought = (sp?.date ?? []).flatMap((cell, i) => {
    const day = cellToIsoDate(text(cell))
    return day ? [{ day, i, name: text(sp.packageName[i]), type: text(sp.type[i]) }] : []
  })
  const money = (rows: { i: number }[]) => {
    const [idr, usd] = ['priceIdr', 'priceUsd'].map((k) => sumOf(sp, k, rows))
    return formatMoney(idr, usd)
  }
  const spans = bought.filter((p) => inSpan(p.day))
  const types = [...new Set(spans.map((p) => p.type))]
  const gained = spans.filter((p) => GAINED_TYPES.includes(p.type) || /, Costume$/.test(p.name))
  const priceOf = (i: number) => formatMoney(num(sp.priceIdr[i]) ?? 0, num(sp.priceUsd[i]) ?? 0)
  const spending: RecapRow[] = spans.length
    ? [
        {
          label: `Total, ${spans.length} ${spans.length === 1 ? 'purchase' : 'purchases'}`,
          value: null,
          change: money(spans),
        },
        // The breakdown would only repeat the total when there is one type.
        ...(types.length < 2 ? [] : types).map((t) => ({
          label: t,
          value: null,
          change: money(spans.filter((p) => p.type === t)),
        })),
        ...gained.map((p) => ({ label: p.name, value: null, change: priceOf(p.i) })),
      ]
    : []

  // Strips, not part of the headline.
  const firstSeen = new Map<string, NikkeGot>()
  for (const r of allPulls) {
    const name = text(cols.AllPulls.nikke[r.i])
    if (!name) continue
    const got = firstSeen.get(name) ?? { name, copies: 0, isNew: false }
    got.copies++
    if (num(cols.AllPulls.copy[r.i]) === 1) got.isNew = true
    firstSeen.set(name, got)
  }
  const nikkes = [...firstSeen.values()].sort(
    (a, b) => Number(b.isNew) - Number(a.isNew) || b.copies - a.copies,
  )
  const costumesGot = gained.map((p): CostumeGot => {
    const found =
      costumes && matchCostume(costumes, nikkeOfPackage(p.name), p.day, num(sp.priceUsd[p.i]))
    return { text: `${p.name} · ${priceOf(p.i)}`, costume: found || null }
  })

  const sections: RecapSection[] = [
    { title: 'Gems and vouchers', rows: gemsAndVouchers },
    { title: 'Mileage', rows: mileage },
    { title: 'Molds opened', rows: moldsOpened },
    { title: 'Shards', rows: shards },
    { title: 'Pulls', rows: pulls },
    { title: 'Spending', rows: spending },
  ]
  return { title, span, sections, pulls: recruitPulls, nikkes, costumes: costumesGot }
}

// Week and Month, anchored on the latest Profile snapshot like the Journal recap.
export function gachaRecap(cols: Columns, costumes: Costume[] | null): GachaRecap {
  const list = snapshots(cols.Profile, PROFILE_COLUMNS)
  if (list.length < 2) return null
  return {
    asOf: list[list.length - 1].day,
    columns: [column('Week', 7, list, cols, costumes), column('Month', 30, list, cols, costumes)],
  }
}
