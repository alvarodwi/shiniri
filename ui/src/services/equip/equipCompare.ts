import { EQUIP_COMPARE_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTabs, rowsOf, type Table } from '@/services/sheets/tabReader'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ReadCell } from '@/types/sheet'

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
export function toEquipRows(t: Table | undefined): EquipRow[] {
  const n = (v: ReadCell) => Number(v) || 0
  return rowsOf(t)
    .map((r) => ({
      manufacturer: r.text('manufacturer'),
      class: r.text('class'),
      slot: r.text('slot'),
      haul: n(r.cell('haul')),
      equipped: n(r.cell('equipped')),
      unused: n(r.cell('unused')),
    }))
    .filter((r) => r.manufacturer && (r.haul || r.equipped))
}

export const readEquipCompare = async (api: SheetsApi): Promise<EquipRow[]> =>
  toEquipRows(
    (await readTabs(api, [{ tab: EQUIP_COMPARE_TAB, columns: [...EQUIP_COMPARE_TAB.headers] }]))[
      EQUIP_COMPARE_TAB.tab
    ],
  )

// A row the Equip grid can draw: manufacturer, class and slot are all ones the app knows.
export const isPlaced = (r: EquipRow) =>
  (MANUFACTURERS as readonly string[]).includes(r.manufacturer) &&
  (CLASS_TYPES as readonly string[]).includes(r.class) &&
  (SLOTS as readonly string[]).includes(r.slot)
