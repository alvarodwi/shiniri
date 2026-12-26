import { COSTUME_DATABASE_TAB } from '@/config/sheets'
import { cellToDateOrBlank } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTabs, rowsOf, type Table, type TabRead } from '@/services/sheets/tabReader'
import type { ReadCell } from '@/types/sheet'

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

function toUsd(cell: ReadCell): number | null {
  const t = String(cell ?? '').trim()
  if (/^free$/i.test(t)) return 0
  const n = t === '' ? Number.NaN : Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

// Blank rows are skipped. priceUsd is the owner's optional column: blank when the sheet lacks it.
export function toCostumes(t: Table | undefined): Costume[] {
  return rowsOf(t).flatMap((r) => {
    const costumeId = r.text('costumeId')
    const nikke = r.text('nikke')
    if (!costumeId || !nikke) return []
    return [
      {
        costumeId,
        nikke,
        costumeName: r.text('costumeName'),
        grade: r.text('grade'),
        source: r.text('source'),
        image: r.text('image'),
        owned: r.text('owned').toUpperCase() === 'TRUE',
        releaseDate: cellToDateOrBlank(r.text('releaseDate')),
        priceUsd: toUsd(r.cell('priceUsd')),
      },
    ]
  })
}

const READ: TabRead = {
  tab: COSTUME_DATABASE_TAB,
  columns: [...COSTUME_DATABASE_TAB.headers, 'priceUsd'],
  optional: ['priceUsd'],
}

// Unformatted, so a date is a serial number.
export const readCostumes = async (api: SheetsApi): Promise<Costume[]> =>
  toCostumes((await readTabs(api, [READ]))[COSTUME_DATABASE_TAB.tab])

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
