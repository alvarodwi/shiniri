import type { GroupDef } from '@/services/report/types'

export const SPECIAL: GroupDef = {
  id: 'special',
  title: 'Special',
  blocks: [
    {
      title: 'Runs by boss',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'special-runs', each: 'boss' }],
    },
    {
      lines: [
        { label: 'Special runs', fact: 'special-runs', values: { boss: 'any boss' } },
        { label: 'Drop rate', fact: 'special-drop-rate' },
        { label: 'Best drop day', fact: 'special-best-day' },
        { label: 'Double days', fact: 'special-double-days' },
      ],
    },
  ],
}
