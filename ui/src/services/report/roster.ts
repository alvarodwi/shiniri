import { ACQUISITION_LOG_TAB, NIKKE_DATABASE_TAB, ROSTER_LOG_TAB } from '@/config/sheets'
import type { GroupDef, Line } from '@/services/report/types'
import type { Columns } from '@/services/stats/facts'
import { formatCount } from '@/services/stats/format'
import { dateFields } from '@/services/stats/ranges'
import { changes, ssrs } from '@/services/stats/rosterFacts'
import { count } from '@/services/stats/rules'

// SSRs with a RosterLog row on or before `day` (owned means having one); null before the first row.
function ownedBy(c: Columns, day: string): number | null {
  const owned = new Set(
    changes(c)
      .filter((r) => r.day <= day)
      .map((r) => r.code),
  )
  const codes = new Set(ssrs(c).map((n) => n.code))
  return owned.size ? [...owned].filter((code) => codes.has(code)).length : null
}
const dayBefore = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10)
const show = (n: number | null) => (n === null ? null : formatCount(n))

const ssrsOwned: Line = {
  label: 'SSRs owned',
  run: {
    reads: [
      { tab: ROSTER_LOG_TAB, columns: ['date', 'nameCode', 'copies'] },
      { tab: NIKKE_DATABASE_TAB, columns: ['nameCode', 'nikke', 'rarity'] },
    ],
    compute: (c, range, today) => {
      const n = ownedBy(c, dateFields(range, today)[1])
      return n === null ? { answer: null } : count(n)
    },
    note: (c, range, today) => {
      const [from] = dateFields(range, today)
      return `at start ${show(ownedBy(c, dayBefore(from))) ?? '—'}`
    },
  },
}

// A first copy with no tracked source is `?`; it has no date, so it ignores the period.
const untracked: Line = {
  label: 'Untracked',
  run: {
    reads: [{ tab: ACQUISITION_LOG_TAB, columns: ['firstCopy'] }],
    undated: true,
    compute: (c) =>
      count(
        c[ACQUISITION_LOG_TAB.tab].firstCopy.filter((x) => String(x ?? '').trim() === '?').length,
      ),
  },
}

export const ROSTER: GroupDef = {
  id: 'roster',
  title: 'Roster',
  blocks: [
    {
      title: 'First copies by source',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'acquisition-first-meetings', each: 'source' }, untracked],
    },
    {
      lines: [
        ssrsOwned,
        { label: 'Roster growth', fact: 'roster-growth' },
        { label: 'Dupes used', fact: 'dupes-used' },
        { label: 'Typical wait', fact: 'dupes-typical-wait' },
        { label: 'Longest wait', fact: 'dupes-longest-wait' },
        { label: 'Upgrade spree', fact: 'dupes-upgrade-spree' },
        { label: 'Release day pickups', fact: 'acquisition-release-day' },
        { label: 'Late arrivals', fact: 'acquisition-late-arrival' },
      ],
    },
    {
      title: 'Overcore',
      lines: [
        { label: 'Count', fact: 'overcore-count' },
        { label: 'Pain total', fact: 'overcore-pain-total' },
        { label: 'Most painful NIKKE', fact: 'overcore-most-painful' },
        { label: 'Worst day', fact: 'overcore-worst-day' },
        { label: 'Blessed streak', fact: 'overcore-blessed-streak' },
      ],
    },
  ],
}
