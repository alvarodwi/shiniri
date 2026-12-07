import { COSTUME_DATABASE_TAB } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { checkHeaders } from '@/services/sheets/tabWriter'

// Read-only view of the CostumeDatabase tab; the cli writes it. Nothing is cached here.

export type Costume = {
  costumeId: string
  nikke: string
  costumeName: string
  grade: string
  source: string
  image: string
  owned: boolean
  releaseDate: string
  // The owner's priceUsd column: 0 for Free or 0, null when blank, other text or missing.
  priceUsd: number | null
}

function toUsd(cell: unknown): number | null {
  const t = String(cell ?? '').trim()
  if (/^free$/i.test(t)) return 0
  const n = t === '' ? NaN : Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

// Data rows only (no header). `priceCol` is the priceUsd column index, omitted when the sheet has none.
export function toCostumes(rows: string[][], priceCol?: number): Costume[] {
  return rows.flatMap((row) => {
    const [costumeId, nikke, costumeName, grade, source, image, owned, releaseDate] =
      COSTUME_DATABASE_TAB.headers.map((_, i) => String(row[i] ?? '').trim())
    if (!costumeId || !nikke) return []
    return [
      {
        costumeId,
        nikke,
        costumeName,
        grade,
        source,
        image,
        owned: owned.toUpperCase() === 'TRUE',
        releaseDate: cellToIsoDate(releaseDate),
        priceUsd: priceCol === undefined ? null : toUsd(row[priceCol]),
      },
    ]
  })
}

export async function readCostumes(api: SheetsApi): Promise<Costume[]> {
  const { spreadsheetId, tab } = COSTUME_DATABASE_TAB
  // Unformatted, so a date is a serial number.
  const [header = [], ...rows] = await api.getValues(
    spreadsheetId,
    `'${tab.replace(/'/g, "''")}'!A1:I`,
    'UNFORMATTED_VALUE',
  )
  checkHeaders(COSTUME_DATABASE_TAB, header)
  // The owner's column sits outside the header check; find it by name.
  const priceCol = header.findIndex((h) => String(h).trim() === 'priceUsd')
  return toCostumes(rows, priceCol < 0 ? undefined : priceCol)
}

// Appended rows follow the game's id order, so the newest costume is the last row.
export const ownedNewestFirst = (costumes: Costume[]): Costume[] =>
  costumes.filter((c) => c.owned).reverse()

export function searchOwned(costumes: Costume[], query: string): Costume[] {
  const q = query.trim().toLowerCase()
  return ownedNewestFirst(costumes).filter(
    (c) => !q || c.nikke.toLowerCase().includes(q) || c.costumeName.toLowerCase().includes(q),
  )
}

export function costumeImage(image: string): string | null {
  const m = /^character\/mi\/([\w-]+\.webp)$/.exec(image.trim())
  return m ? `${import.meta.env.BASE_URL}img/nikke/mi/${m[1]}` : null
}

export type MonthGroup = { month: string; costumes: Costume[] }

// Newest release first, undated last. The sort is stable, so equal dates keep the order given.
export const newestReleaseFirst = (costumes: Costume[]): Costume[] =>
  [...costumes].sort((a, b) =>
    !a.releaseDate || !b.releaseDate
      ? Number(!a.releaseDate) - Number(!b.releaseDate)
      : b.releaseDate.localeCompare(a.releaseDate),
  )

// Consecutive costumes released in the same month, in the order given; '' groups undated ones.
export function byReleaseMonth(costumes: Costume[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const c of costumes) {
    const month = c.releaseDate.slice(0, 7)
    const last = groups.at(-1)
    if (last?.month === month) last.costumes.push(c)
    else groups.push({ month, costumes: [c] })
  }
  return groups
}

// `character/mi/mi_c{rid:03}_{skin:02}_s.webp` (the CLI's image_path), parsed once so a Nikke's
// skins can be joined on rid, not on the name the owner may rename.
const SKIN_IMAGE = /^character\/mi\/mi_c(\d+)_(\d+)_s\.webp$/

export function parseSkin(image: string): { rid: number; skin: number } | null {
  const m = SKIN_IMAGE.exec(image.trim())
  return m ? { rid: Number(m[1]), skin: Number(m[2]) } : null
}

export type Skin = { skin: number; costume: Costume }

// Costumes grouped by rid, skin ascending. Unparseable paths and skin 0 (the base, which the
// Nikke row owns) are left out.
export function skinsByRid(costumes: Costume[]): Map<number, Skin[]> {
  const out = new Map<number, Skin[]>()
  for (const costume of costumes) {
    const p = parseSkin(costume.image)
    if (!p || p.skin === 0) continue
    out.set(p.rid, [...(out.get(p.rid) ?? []), { skin: p.skin, costume }])
  }
  for (const list of out.values()) list.sort((a, b) => a.skin - b.skin)
  return out
}

// Thumbnail (`mi`) or whole-body (`full`) art of one skin.
export const skinArt = (kind: 'mi' | 'full', rid: number, skin: number): string => {
  const id = `c${String(rid).padStart(3, '0')}_${String(skin).padStart(2, '0')}`
  return `${import.meta.env.BASE_URL}img/nikke/${kind}/${kind === 'mi' ? `mi_${id}_s` : id}.webp`
}
