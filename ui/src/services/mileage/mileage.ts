import { EVENT_TAB, EXCHANGE_TAB, ORDINARY_TAB, PROFILE_TAB } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTab } from '@/services/overcore/overcore'

// One pull earns 1 mileage; one exchanged copy costs SPARK.
export const SPARK = 200

// The bar under a balance in the after-this-save tally, as 0-1 positions: kept up to lo, then the
// change up to hi. A spend is measured against what the balance had, so a bigger spend hatches more.
// A gain is measured inside the step `after` lands in (a step of 1 has none to show); crossing a step
// starts the new one at 0. Null when nothing changes or the balance goes negative.
export function balanceTrack(before: number, after: number, step: number) {
  if (after === before || after < 0) return null
  if (after < before) return { lo: after / before, hi: 1, gain: false, now: after, max: before }
  if (step <= 1) return null
  const start = Math.floor(after / step) * step
  const at = (n: number) => Math.min(Math.max(n - start, 0), step) / step
  return { lo: at(before), hi: at(after), gain: true, now: after - start, max: step }
}

export type MileageKind = 'gold' | 'silver'
export type StockKind = 'gems' | 'advVouchers' | 'vouchers'
const STOCKS: Record<StockKind, string[]> = {
  gems: ['paidGems', 'freeGems'],
  advVouchers: ['advRecruitVouchers'],
  vouchers: ['recruitVouchers'],
}
// Despite the name, any balance with its snapshot date.
export type Mileage = { balance: number; since: string }

const day = (c: unknown) => cellToIsoDate(String(c ?? ''))

// The latest Profile row dated with a number in any of `cols`, as [row, summed value].
function snapshot(profile: unknown[][], cols: string[]) {
  const idx = cols.map((c) => PROFILE_TAB.headers.indexOf(c))
  const has = (r: unknown[]) =>
    idx.some((i) => String(r[i] ?? '').trim() !== '' && !isNaN(Number(r[i])))
  const snap = profile
    .slice(1)
    .filter((r) => day(r[0]) && has(r))
    .reduce<unknown[] | null>((a, r) => (!a || day(r[0]) >= day(a[0]) ? r : a), null)
  return snap && { since: day(snap[0]), value: idx.reduce((n, i) => n + (Number(snap[i]) || 0), 0) }
}

// Sum of `column` over rows dated after `since`; same-day rows can't be placed against the snapshot.
const after = (rows: unknown[][], tab: TabSpec, column: string, since: string) =>
  rows
    .slice(1)
    .filter((r) => day(r[0]) > since)
    .reduce((n, r) => n + (Number(r[tab.headers.indexOf(column)]) || 0), 0)

// The latest Profile snapshot, plus pulls and minus exchanges dated after its game day. Same-day rows
// are skipped: a row has no time, so it can't be placed before or after the snapshot. Every input
// includes its header row. Null without a dated Profile row.
export function mileageBalance(
  profile: unknown[][],
  pulls: unknown[][],
  exchange: unknown[][],
  kind: MileageKind,
): Mileage | null {
  const snap = snapshot(profile, [`${kind}Mileage`])
  if (!snap) return null
  const source = kind === 'gold' ? 'Gold Mileage' : 'Silver Mileage'
  const earned = after(pulls, kind === 'gold' ? EVENT_TAB : ORDINARY_TAB, 'pulls', snap.since)
  const spent = exchange
    .slice(1)
    .filter((r) => day(r[0]) > snap.since && String(r[2] ?? '').trim() === source).length
  return { balance: snap.value + earned - spent * SPARK, since: snap.since }
}

// Gems and vouchers: the Profile snapshot minus what Event and Ordinary rows spent after it. Income and
// purchases aren't logged, so this only ever falls. Event pays with advanced vouchers, Ordinary with
// plain ones; both pay gems.
export function stockBalance(
  profile: unknown[][],
  event: unknown[][],
  ordinary: unknown[][],
  kind: StockKind,
): Mileage | null {
  const snap = snapshot(profile, STOCKS[kind])
  if (!snap) return null
  const spent =
    (kind !== 'vouchers'
      ? after(event, EVENT_TAB, kind === 'gems' ? 'gems' : 'tickets', snap.since)
      : 0) +
    (kind !== 'advVouchers'
      ? after(ordinary, ORDINARY_TAB, kind === 'gems' ? 'gems' : 'tickets', snap.since)
      : 0)
  return { balance: snap.value - spent, since: snap.since }
}

// All balances from one read of each tab.
export async function readMileages(
  api: SheetsApi,
): Promise<Record<MileageKind | StockKind, Mileage | null>> {
  const [profile, event, ordinary, exchange] = await Promise.all(
    [PROFILE_TAB, EVENT_TAB, ORDINARY_TAB, EXCHANGE_TAB].map((t) => readTab(api, t)),
  )
  return {
    gold: mileageBalance(profile, event, exchange, 'gold'),
    silver: mileageBalance(profile, ordinary, exchange, 'silver'),
    gems: stockBalance(profile, event, ordinary, 'gems'),
    advVouchers: stockBalance(profile, event, ordinary, 'advVouchers'),
    vouchers: stockBalance(profile, event, ordinary, 'vouchers'),
  }
}
