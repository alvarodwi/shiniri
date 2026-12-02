import { EVENT_TAB, EXCHANGE_TAB, ORDINARY_TAB, PROFILE_TAB } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTab } from '@/services/overcore/overcore'

// One pull earns 1 mileage; one exchanged copy costs SPARK.
export const SPARK = 200

export type MileageKind = 'gold' | 'silver'
export type Mileage = { balance: number; since: string }

const day = (c: unknown) => cellToIsoDate(String(c ?? ''))

// The latest Profile snapshot, plus pulls and minus exchanges dated after its game day. Same-day rows
// are skipped: a row has no time, so it can't be placed before or after the snapshot. Every input
// includes its header row. Null without a dated Profile row.
export function mileageBalance(
  profile: unknown[][],
  pulls: unknown[][],
  exchange: unknown[][],
  kind: MileageKind,
): Mileage | null {
  const col = PROFILE_TAB.headers.indexOf(`${kind}Mileage`)
  const snap = profile
    .slice(1)
    .filter((r) => day(r[0]) && String(r[col] ?? '').trim() !== '' && !isNaN(Number(r[col])))
    .reduce<unknown[] | null>((a, r) => (!a || day(r[0]) >= day(a[0]) ? r : a), null)
  if (!snap) return null
  const since = day(snap[0])
  const pullsCol = (kind === 'gold' ? EVENT_TAB : ORDINARY_TAB).headers.indexOf('pulls')
  const source = kind === 'gold' ? 'Gold Mileage' : 'Silver Mileage'
  const earned = pulls
    .slice(1)
    .filter((r) => day(r[0]) > since)
    .reduce((n, r) => n + (Number(r[pullsCol]) || 0), 0)
  const spent = exchange
    .slice(1)
    .filter((r) => day(r[0]) > since && String(r[2] ?? '').trim() === source).length
  return { balance: Number(snap[col]) + earned - spent * SPARK, since }
}

// Both balances from one read of each tab.
export async function readMileages(api: SheetsApi): Promise<Record<MileageKind, Mileage | null>> {
  const [profile, event, ordinary, exchange] = await Promise.all(
    [PROFILE_TAB, EVENT_TAB, ORDINARY_TAB, EXCHANGE_TAB].map((t) => readTab(api, t)),
  )
  return {
    gold: mileageBalance(profile, event, exchange, 'gold'),
    silver: mileageBalance(profile, ordinary, exchange, 'silver'),
  }
}
