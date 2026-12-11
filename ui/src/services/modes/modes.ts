import { MOLD_TAB, PROFILE_TAB } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { towerShardsOf, type TowerShardKey } from '@/services/molds/moldRows'
import { readTab } from '@/services/overcore/overcore'
import { MAKERS } from '@/services/tower/rotation'

export type TowerNow = {
  tower: string
  floor: number | null
  shards: { normal: number; perfect: number } | null
}

export type Modes = {
  campaign: { easy: string | null; normal: string | null; hard: string | null }
  tribe: number | null
  towers: TowerNow[]
  // The day of the latest Profile row when it is older than today, else null.
  stale: string | null
}

// Profile rows are appended, so the last non-blank cell of a column is the newest.
function latest(rows: string[][], head: string[], column: string): string | null {
  const col = head.indexOf(column)
  const cell =
    col < 0
      ? undefined
      : rows
          .map((r) => String(r[col] ?? '').trim())
          .filter(Boolean)
          .at(-1)
  return cell ?? null
}

const floorOf = (cell: string | null) => (cell !== null && /^\d+$/.test(cell) ? Number(cell) : null)

// Rows are the Mold and Profile tabs, header first. Floors are the newest the Profile holds; shards
// are what the Molds page shows for those floors.
export function buildModes(moldRows: string[][], profileRows: string[][], today: string): Modes {
  const head = (profileRows[0] ?? []).map(String)
  const rows = profileRows.slice(1)
  const shards = towerShardsOf(moldRows, profileRows)
  const lastDay = rows
    .map((r) => cellToIsoDate(String(r[0] ?? '')))
    .filter(Boolean)
    .at(-1)
  return {
    campaign: {
      easy: latest(rows, head, 'easyCampaign'),
      normal: latest(rows, head, 'normalCampaign'),
      hard: latest(rows, head, 'hardCampaign'),
    },
    tribe: floorOf(latest(rows, head, 'tribeTower')),
    towers: MAKERS.map((tower) => {
      const floor = floorOf(latest(rows, head, `${tower.toLowerCase()}Tower`))
      const at = (perfect: boolean) =>
        shards![`${tower}${perfect ? ' Perfect' : ''} Mold` as TowerShardKey]
      return {
        tower,
        floor,
        shards: floor !== null && shards ? { normal: at(false), perfect: at(true) } : null,
      }
    }),
    stale: lastDay && lastDay < today ? lastDay : null,
  }
}

export async function readModes(api: SheetsApi, today: string): Promise<Modes> {
  const [mold, profile] = await Promise.all([readTab(api, MOLD_TAB), readTab(api, PROFILE_TAB)])
  return buildModes(mold, profile, today)
}
