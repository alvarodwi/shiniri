import { PROFILE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import {
  SHARD_READS,
  TOWER_COLUMNS,
  towerShardsOf,
  type TowerShardKey,
} from '@/services/molds/moldRows'
import {
  latest,
  readTabs,
  rowsOf,
  text,
  type Columns,
  type Row,
  type TabRead,
} from '@/services/sheets/tabReader'
import { MAKERS } from '@/services/tower/rotation'

export type TowerNow = {
  tower: string
  floor: number | null
  shards: { normal: number; perfect: number } | null
}

export type Modes = {
  campaign: { normal: string | null; hard: string | null }
  tribe: number | null
  towers: TowerNow[]
  // The day of the latest Profile row when it is older than today, else null.
  stale: string | null
}

const latestText = (rows: Row[], column: string) => text(latest(rows, column)) || null

const floorOf = (cell: string | null) => (cell !== null && /^\d+$/.test(cell) ? Number(cell) : null)

const PROFILE_COLUMNS = ['date', 'normalCampaign', 'hardCampaign', 'tribeTower', ...TOWER_COLUMNS]
export const MODES_READS: TabRead[] = [
  SHARD_READS[0],
  { tab: PROFILE_TAB, columns: PROFILE_COLUMNS },
]

// Floors are the newest the Profile holds; shards are what the Molds page shows for those floors.
export function buildModes(cols: Columns, today: string): Modes {
  const rows = rowsOf(cols.Profile)
  const shards = towerShardsOf(cols.Mold, cols.Profile)
  const lastDay = rows.filter((r) => r.day).at(-1)?.day
  return {
    campaign: {
      normal: latestText(rows, 'normalCampaign'),
      hard: latestText(rows, 'hardCampaign'),
    },
    tribe: floorOf(latestText(rows, 'tribeTower')),
    towers: MAKERS.map((tower) => {
      const floor = floorOf(latestText(rows, `${tower.toLowerCase()}Tower`))
      const at = (perfect: boolean) =>
        shards?.[`${tower}${perfect ? ' Perfect' : ''} Mold` as TowerShardKey]
      const normal = at(false)
      const perfect = at(true)
      return {
        tower,
        floor,
        shards:
          floor !== null && normal !== undefined && perfect !== undefined
            ? { normal, perfect }
            : null,
      }
    }),
    stale: lastDay && lastDay < today ? lastDay : null,
  }
}

export async function readModes(api: SheetsApi, today: string): Promise<Modes> {
  return buildModes(await readTabs(api, MODES_READS), today)
}
