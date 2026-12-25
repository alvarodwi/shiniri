import { beforeEach } from 'vitest'

import { COSTUME_DATABASE_TAB, SPREADSHEETS } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { createMockSheetsApi } from '@/services/mock/mockSheetsApi'
import { readCache, useSheetsApi } from '@/stores/authStore'
import type { Cell } from '@/types/sheet'

// The Google Sheet for a test file: importing this gives every test an empty one and an empty read cache.

type Tab = [TabSpec, Cell[][]]

/** Replaces the sheet with one that holds only these tabs, and an AuditLog per spreadsheet. */
export function fillSheet(...tabs: Tab[]): SheetsApi {
  const sheets: Record<string, Record<string, Cell[][]>> = {}
  const audits = SPREADSHEETS.map(({ audit }): Tab => [audit, []])
  for (const [spec, rows] of [...audits, ...tabs])
    (sheets[spec.spreadsheetId] ??= {})[spec.tab] = [[...spec.headers], ...rows]
  const api = createMockSheetsApi(sheets)
  useSheetsApi(api)
  return api
}

/** A row in the order of its tab's headers. Columns left out are blank. */
function row(spec: TabSpec, cells: Record<string, Cell>): Cell[] {
  const unknown = Object.keys(cells).filter((name) => !spec.headers.includes(name))
  if (unknown.length) throw new Error(`${spec.tab} has no column ${unknown.join(', ')}`)
  return spec.headers.map((name) => cells[name] ?? '')
}

type CostumeCells = {
  costumeId: number
  nikke: string
  costumeName: string
  owned: boolean
  releaseDate: string
}

/** Rows of CostumeDatabase, all owned unless they say otherwise. */
export const costumes = (...given: Partial<CostumeCells>[]): Tab => [
  COSTUME_DATABASE_TAB,
  given.map((cells, i) =>
    row(COSTUME_DATABASE_TAB, {
      costumeId: i + 1,
      nikke: 'Rapi',
      costumeName: `Costume ${i + 1}`,
      owned: true,
      releaseDate: '2026-01-01',
      ...cells,
    }),
  ),
]

beforeEach(async () => {
  fillSheet()
  await readCache.clear()
  readCache.staleReadAt.value = null
})
