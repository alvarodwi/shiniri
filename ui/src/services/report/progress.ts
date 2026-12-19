import { LEVEL_TAB } from '@/config/sheets'
import type { GroupDef, Line } from '@/services/report/types'
import { milestones } from '@/services/stats/levelFacts'
import { dateFields } from '@/services/stats/ranges'

// From the last level before the period (else its first milestone) to the last one inside it.
const accountLevel: Line = {
  label: 'Account level',
  run: {
    reads: [{ tab: LEVEL_TAB, columns: ['synchroLevel', 'date'] }],
    compute: (c, range, today) => {
      const [from, to] = dateFields(range, today)
      const list = milestones(c)
      const inside = list.filter((m) => m.day >= from && m.day <= to)
      if (!inside.length) return { answer: null }
      const start = list.filter((m) => m.day < from).at(-1) ?? inside[0]
      return { answer: `${start.level} → ${inside.at(-1)!.level}` }
    },
  },
}

const RESOURCES = [
  'total gems',
  'credits',
  'battle data',
  'core dust',
  'recruit vouchers',
  'advanced recruit vouchers',
  'silver mileage',
  'gold mileage',
]
export const PROGRESS: GroupDef = {
  id: 'progress',
  title: 'Progress',
  blocks: [
    {
      title: 'Account',
      lines: [
        accountLevel,
        { label: 'Level jumps', fact: 'levellog-jumps' },
        { label: 'Level-up pace', fact: 'levellog-pace' },
        { label: 'Slowest 5 levels', fact: 'levellog-slowest' },
      ],
    },
    {
      title: 'Resource change',
      lines: RESOURCES.map((what) => ({ label: what, fact: 'profile-change', values: { what } })),
    },
    {
      lines: [
        { label: 'Unfinished days', fact: 'profile-unfinished' },
        { label: 'Daily streak', fact: 'profile-streak' },
        { label: 'Usual finish time', fact: 'profile-usual-time' },
      ],
    },
  ],
}
