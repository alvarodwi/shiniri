import { UNION_RAID_TAB, UNION_SEASON_TAB } from '@/config/sheets'
import type { GroupDef, Line } from '@/services/report/types'
import type { Columns } from '@/services/stats/facts'
import { formatCount } from '@/services/stats/format'
import { hard } from '@/services/stats/unionRaidFacts'

const seasonOf = (range: string) =>
  /^in (\d{4})$/.test(range) ? `seasons in ${range.slice(3)}` : 'any season'

// Hard hits by the level on the row; if no row carries a level, one hits figure instead.
const hardHits: Line = {
  label: 'Hits',
  runRows: {
    reads: [
      { tab: UNION_RAID_TAB, columns: ['nickname', 'season', 'mode', 'level'] },
      { tab: UNION_SEASON_TAB, columns: ['season', 'startDate'] },
    ],
    rows: (c: Columns, range) => {
      const list = hard(c, { season: seasonOf(range) })
      const levels = [...new Set(list.map((h) => h.level).filter((l) => l > 0))].sort(
        (a, b) => a - b,
      )
      if (!levels.length)
        return list.length ? [{ label: 'Hits', value: formatCount(list.length) }] : []
      const rows = levels.map((l) => ({
        label: `Level ${l}`,
        value: formatCount(list.filter((h) => h.level === l).length),
      }))
      const bare = list.filter((h) => !(h.level > 0)).length
      return bare ? [...rows, { label: 'No level', value: formatCount(bare) }] : rows
    },
  },
}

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
    { title: 'Union raid: hard hits by level', bar: true, total: 'sum', lines: [hardHits] },
    {
      title: 'Union raid',
      lines: [
        { label: 'Unused hits', fact: 'unionraid-unused-hits', values: { mode: 'Hard' } },
        { label: 'Seasons joined', fact: 'unionraid-seasons-joined' },
        { label: 'Hard season damage', fact: 'unionraid-hard-season-damage' },
        { label: 'Biggest hard hit', fact: 'unionraid-biggest-hard-hit' },
        { label: 'Level 4 seasons', fact: 'unionraid-level-4-seasons' },
      ],
    },
  ],
}
