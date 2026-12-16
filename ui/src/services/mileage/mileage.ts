import { EVENT_TAB, EXCHANGE_TAB, ORDINARY_TAB, PROFILE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { datedRows, readTabs, type Table, type TabRead } from '@/services/sheets/tabReader'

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

// The latest dated Profile row with a number in any of `cols`, as its day and summed value.
function snapshot(profile: Table | undefined, cols: string[]) {
  const snap = datedRows(profile)
    .filter((r) => cols.some((c) => r.num(c) !== null))
    .at(-1)
  return snap && { since: snap.day, value: cols.reduce((n, c) => n + (snap.num(c) ?? 0), 0) }
}

// Rows dated after `since`; same-day rows can't be placed against the snapshot.
const after = (t: Table | undefined, since: string) => datedRows(t).filter((r) => r.day > since)
const sumAfter = (t: Table | undefined, column: string, since: string) =>
  after(t, since).reduce((n, r) => n + (r.num(column) ?? 0), 0)

// The latest Profile snapshot, plus pulls and minus exchanges dated after its game day. Same-day rows
// are skipped: a row has no time, so it can't be placed before or after the snapshot. Null without a
// dated Profile row.
export function mileageBalance(
  profile: Table | undefined,
  pulls: Table | undefined,
  exchange: Table | undefined,
  kind: MileageKind,
): Mileage | null {
  const snap = snapshot(profile, [`${kind}Mileage`])
  if (!snap) return null
  const source = kind === 'gold' ? 'Gold Mileage' : 'Silver Mileage'
  const earned = sumAfter(pulls, 'pulls', snap.since)
  const spent = after(exchange, snap.since).filter((r) => r.text('source') === source).length
  return { balance: snap.value + earned - spent * SPARK, since: snap.since }
}

// Gems and vouchers: the Profile snapshot minus what Event and Ordinary rows spent after it. Income and
// purchases aren't logged, so this only ever falls. Event pays with advanced vouchers, Ordinary with
// plain ones; both pay gems.
export function stockBalance(
  profile: Table | undefined,
  event: Table | undefined,
  ordinary: Table | undefined,
  kind: StockKind,
): Mileage | null {
  const snap = snapshot(profile, STOCKS[kind])
  if (!snap) return null
  const column = kind === 'gems' ? 'gems' : 'tickets'
  const spent =
    (kind !== 'vouchers' ? sumAfter(event, column, snap.since) : 0) +
    (kind !== 'advVouchers' ? sumAfter(ordinary, column, snap.since) : 0)
  return { balance: snap.value - spent, since: snap.since }
}

const READS: TabRead[] = [
  {
    tab: PROFILE_TAB,
    columns: ['date', 'goldMileage', 'silverMileage', ...Object.values(STOCKS).flat()],
  },
  { tab: EVENT_TAB, columns: ['date', 'gems', 'tickets', 'pulls'] },
  { tab: ORDINARY_TAB, columns: ['date', 'gems', 'tickets', 'pulls'] },
  { tab: EXCHANGE_TAB, columns: ['date', 'source'] },
]

// All balances from one read.
export async function readMileages(
  api: SheetsApi,
): Promise<Record<MileageKind | StockKind, Mileage | null>> {
  const {
    Profile: profile,
    Event: event,
    Ordinary: ordinary,
    Exchange: exchange,
  } = await readTabs(api, READS)
  return {
    gold: mileageBalance(profile, event, exchange, 'gold'),
    silver: mileageBalance(profile, ordinary, exchange, 'silver'),
    gems: stockBalance(profile, event, ordinary, 'gems'),
    advVouchers: stockBalance(profile, event, ordinary, 'advVouchers'),
    vouchers: stockBalance(profile, event, ordinary, 'vouchers'),
  }
}
