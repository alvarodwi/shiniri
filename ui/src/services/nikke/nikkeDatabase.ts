import { NIKKE_DATABASE_TAB } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { checkHeaders } from '@/services/sheets/tabWriter'

// Read-only view of the NikkeDatabase tab; the cli writes it. Nothing is cached here.

export type Nikke = {
  nameCode: string
  name: string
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

// Data rows only (no header). Blank or short rows are skipped or padded, never a crash.
export function toNikkes(rows: string[][]): Nikke[] {
  return rows.flatMap((row) => {
    const [
      nameCode,
      name,
      rarity,
      manufacturer,
      cls,
      burst,
      element,
      weapon,
      resourceId,
      date,
      limited,
      overspec,
    ] = NIKKE_DATABASE_TAB.headers.map((_, i) => String(row[i] ?? '').trim())
    if (!nameCode || !name) return []
    const releaseDate = cellToIsoDate(date)
    return [
      {
        nameCode,
        name,
        rarity,
        manufacturer,
        class: cls,
        burst,
        element,
        weapon,
        resourceId,
        releaseDate,
        limited: limited.toUpperCase() === 'TRUE',
        overspec: overspec.toUpperCase() === 'TRUE',
      },
    ]
  })
}

export async function readNikkes(api: SheetsApi): Promise<Nikke[]> {
  const { spreadsheetId, tab, headers } = NIKKE_DATABASE_TAB
  const last = String.fromCharCode(64 + headers.length)
  // Unformatted, so ids carry no number formatting and a typed date is a serial number.
  const [header = [], ...rows] = await api.getValues(
    spreadsheetId,
    `'${tab.replace(/'/g, "''")}'!A1:${last}`,
    'UNFORMATTED_VALUE',
  )
  checkHeaders(NIKKE_DATABASE_TAB, header)
  return toNikkes(rows)
}

export function nikkeIcon(resourceId: string): string | null {
  const id = resourceId.trim()
  return /^\d+$/.test(id)
    ? `${import.meta.env.BASE_URL}img/nikke/si/c${id.padStart(3, '0')}.webp`
    : null
}

// The picker offers the first five; the database page adds rarity and the two toggles.
export const FILTER_KEYS = [
  'manufacturer',
  'class',
  'weapon',
  'element',
  'burst',
  'rarity',
] as const
export type FilterKey = (typeof FILTER_KEYS)[number]
export type Filters = Record<FilterKey, string[]> & { limited: boolean; overspec: boolean }
export const noFilters = (): Filters => ({
  manufacturer: [],
  class: [],
  weapon: [],
  element: [],
  burst: [],
  rarity: [],
  limited: false,
  overspec: false,
})

// Filter + name search for the picker sheet, in sheet order. Within one attribute the picks are
// OR (Fire or Wind); across attributes they are AND. Values compare case-insensitively.
export function filterNikkes(nikkes: Nikke[], query: string, filters: Filters): Nikke[] {
  const q = query.trim().toLowerCase()
  return nikkes.filter(
    (n) =>
      n.name.toLowerCase().includes(q) &&
      (!filters.limited || n.limited) &&
      (!filters.overspec || n.overspec) &&
      FILTER_KEYS.every(
        (k) => !filters[k].length || filters[k].some((v) => v.toLowerCase() === n[k].toLowerCase()),
      ),
  )
}

// For each filter chip, how many Nikkes a tap on it would show on top of the name search and the
// OTHER attributes' picks (its own attribute's picks are OR, so they do not narrow it). A chip at 0
// leads nowhere with the current combination.
export function facetCounts(
  nikkes: Nikke[],
  query: string,
  filters: Filters,
): Record<FilterKey, Map<string, number>> {
  const out = {} as Record<FilterKey, Map<string, number>>
  for (const key of FILTER_KEYS) {
    const pool = filterNikkes(nikkes, query, { ...filters, [key]: [] })
    const m = new Map<string, number>()
    for (const n of pool) m.set(n[key].toLowerCase(), (m.get(n[key].toLowerCase()) ?? 0) + 1)
    out[key] = m
  }
  return out
}

// The values to offer for one attribute, lower-case: every known one in game order (so a small pool
// still shows all the icons), then any other value found in the data. filterNikkes ignores case.
export function attrOptions(nikkes: Nikke[], key: FilterKey): string[] {
  const known = ATTR_ORDER[key]
  const extra = nikkes.map((n) => n[key].toLowerCase()).filter((v) => v && !known.includes(v))
  return [...known, ...new Set(extra)]
}
const ATTR_ORDER: Record<FilterKey, string[]> = {
  manufacturer: ['elysion', 'missilis', 'tetra', 'pilgrim', 'abnormal'],
  class: ['attacker', 'defender', 'supporter'],
  weapon: ['ar', 'smg', 'sg', 'sr', 'rl', 'mg'],
  element: ['fire', 'water', 'wind', 'iron', 'electronic'],
  burst: ['step1', 'step2', 'step3', 'allstep'],
  rarity: ['ssr', 'sr', 'r'],
}

// Short name under an icon: AR, Fire, I, II, III, All.
export function attrLabel(key: FilterKey, value: string): string {
  const v = value.trim()
  if (key === 'burst') {
    const step = /(\d)$/.exec(v)
    return step ? ['I', 'II', 'III'][Number(step[1]) - 1] : /^all/i.test(v) ? 'All' : v
  }
  return v.length <= 3 ? v.toUpperCase() : v.charAt(0).toUpperCase() + v.slice(1).toLowerCase()
}

// Icon file for any filterable value: Step1..3 -> burst1..3, AllStep -> burstp, Electronic -> electric.
export function attrIcon(key: Exclude<FilterKey, 'rarity'>, value: string): string {
  const v = value.trim().toLowerCase()
  const file =
    key === 'burst'
      ? `burst${/(\d)$/.exec(v)?.[1] ?? 'p'}`
      : `${{ manufacturer: 'corp', class: 'class', weapon: 'weapon', element: 'ele' }[key]}_${v === 'electronic' ? 'electric' : v}`
  return `${import.meta.env.BASE_URL}img/icons/icn_${file}.webp`
}
