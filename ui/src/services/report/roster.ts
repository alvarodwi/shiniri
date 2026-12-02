import type { GroupDef } from '@/services/report/types'

export const ROSTER: GroupDef = {
  id: 'roster',
  title: 'Roster',
  blocks: [
    {
      title: 'First copies by source',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'acquisition-first-meetings', each: 'source' }],
    },
    {
      lines: [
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
