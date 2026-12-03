import { EQUIP_COMPARE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { checkHeaders } from '@/services/sheets/tabWriter'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'

// Read-only view of the EquipCompare tab; a sheet formula builds it (docs/sheet-formulas.md).

export type EquipRow = {
  manufacturer: string
  class: string
  slot: string
  haul: number
  equipped: number
  unused: number
}

// A formula cell can be blank or an error; both count as 0. Rows with nothing logged or worn are dropped.
export function toEquipRows(rows: unknown[][]): EquipRow[] {
  const n = (v: unknown) => Number(v) || 0
  return rows
    .map((r) => ({
      manufacturer: String(r[0] ?? '').trim(),
      class: String(r[1] ?? '').trim(),
      slot: String(r[2] ?? '').trim(),
      haul: n(r[3]),
      equipped: n(r[4]),
      unused: n(r[5]),
    }))
    .filter((r) => r.manufacturer && (r.haul || r.equipped))
}

export async function readEquipCompare(api: SheetsApi): Promise<EquipRow[]> {
  const { spreadsheetId, tab } = EQUIP_COMPARE_TAB
  const [header = [], ...rows] = await api.getValues(
    spreadsheetId,
    `'${tab}'!A1:F`,
    'UNFORMATTED_VALUE',
  )
  checkHeaders(EQUIP_COMPARE_TAB, header)
  return toEquipRows(rows)
}

// A row the Equip grid can draw: manufacturer, class and slot are all ones the app knows.
export const isPlaced = (r: EquipRow) =>
  (MANUFACTURERS as readonly string[]).includes(r.manufacturer) &&
  (CLASS_TYPES as readonly string[]).includes(r.class) &&
  (SLOTS as readonly string[]).includes(r.slot)
