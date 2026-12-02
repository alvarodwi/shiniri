import type { GroupDef } from '@/services/report/types'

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
