import type { GroupDef } from '@/services/report/types'

export const RAIDS: GroupDef = {
  id: 'raids',
  title: 'Raids',
  blocks: [
    {
      title: 'Solo raid: frames by tier',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'soloraid-frames', each: 'frame' }],
    },
    {
      title: 'Solo raid',
      lines: [
        { label: 'Average rank', fact: 'soloraid-average-rank' },
        { label: 'Best rank', fact: 'soloraid-best-rank' },
        { label: 'Highest damage', fact: 'soloraid-top-damage' },
        { label: 'Power creep', fact: 'soloraid-power-creep' },
      ],
    },
    {
      title: 'Union raid',
      lines: [
        { label: 'Hits', fact: 'unionraid-union-raid-hits', values: { mode: 'Hard' } },
        { label: 'Unused hits', fact: 'unionraid-unused-hits', values: { mode: 'Hard' } },
        { label: 'Seasons joined', fact: 'unionraid-seasons-joined' },
        { label: 'Hard season damage', fact: 'unionraid-hard-season-damage' },
        { label: 'Biggest hard hit', fact: 'unionraid-biggest-hard-hit' },
        { label: 'Level 4 seasons', fact: 'unionraid-level-4-seasons' },
      ],
    },
  ],
}
