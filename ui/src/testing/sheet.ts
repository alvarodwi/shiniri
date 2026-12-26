import { beforeEach } from 'vitest'

import { COSTUME_DATABASE_TAB, NIKKE_DATABASE_TAB, SPREADSHEETS } from '@/config/sheets'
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

/** Rows of any tab, by column name. With no rows, the tab has only its headers. */
export const rows = (spec: TabSpec, ...given: Record<string, Cell>[]): Tab => [
  spec,
  given.map((cells) => row(spec, cells)),
]

/** What a tab holds below its headers. The sheet leaves out blank cells at the end of a row. */
export async function logged(api: SheetsApi, spec: TabSpec): Promise<string[][]> {
  const all = await api.getValues(spec.spreadsheetId, `'${spec.tab}'!A:Z`)
  return all.slice(1)
}

type NikkeCells = {
  nameCode: number
  nikke: string
  rarity: string
  manufacturer: string
  class: string
  burst: string
  element: string
  weapon: string
  resourceId: string
  releaseDate: string
  limited: boolean
  overspec: boolean
}

/** Rows of NikkeDatabase: plain Elysion SSRs unless they say otherwise. */
export const nikkes = (...given: (Partial<NikkeCells> & { nikke: string })[]): Tab =>
  rows(
    NIKKE_DATABASE_TAB,
    ...given.map((cells, i) => ({
      nameCode: 5001 + i,
      rarity: 'SSR',
      manufacturer: 'ELYSION',
      class: 'Attacker',
      burst: 'Step3',
      element: 'Fire',
      weapon: 'AR',
      resourceId: String(10 + i),
      releaseDate: '2022-11-04',
      limited: false,
      overspec: false,
      ...cells,
    })),
  )

type CostumeCells = {
  costumeId: number
  nikke: string
  costumeName: string
  grade: string
  source: string
  image: string
  owned: boolean
  releaseDate: string
  priceUsd: number | string
}

/** Rows of CostumeDatabase with the owner's price column, all owned unless they say otherwise. */
export const costumes = (...given: Partial<CostumeCells>[]): Tab =>
  rows(
    { ...COSTUME_DATABASE_TAB, headers: [...COSTUME_DATABASE_TAB.headers, 'priceUsd'] },
    ...given.map((cells, i) => ({
      costumeId: i + 1,
      nikke: 'Rapi',
      costumeName: `Costume ${i + 1}`,
      owned: true,
      releaseDate: '2026-01-01',
      ...cells,
    })),
  )

/** Answers a read or a write as a sheet that can't be reached does. */
export const away = () => Promise.reject(new Error('Google is away.'))

/** The sheet, but with every read of one tab answered by this. */
export const failing = (api: SheetsApi, tabName: string, answer = away): SheetsApi => ({
  ...api,
  getValues: (id, range, render) =>
    range.includes(tabName) ? answer() : api.getValues(id, range, render),
  batchGetValues: (id, ranges, render) =>
    ranges.some((r) => r.includes(tabName)) ? answer() : api.batchGetValues!(id, ranges, render),
})

/** Makes each read of one tab, or of any, wait until the function this returns is called. */
export function holding(api: SheetsApi, tabName = '') {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  useSheetsApi({
    ...api,
    batchGetValues: async (id, ranges, render) => {
      if (ranges.some((r) => r.includes(tabName))) await held
      return api.batchGetValues!(id, ranges, render)
    },
  })
  return release
}

beforeEach(async () => {
  fillSheet()
  await readCache.clear()
  readCache.staleReadAt.value = null
})
