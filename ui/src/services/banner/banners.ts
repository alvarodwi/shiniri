import { costumeImage } from '@/services/costume/costumeDatabase'
import type { Costume } from '@/services/costume/costumeDatabase'
import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import { daysBetween } from '@/services/stats/rules'

export type Banner = {
  kind: 'nikke' | 'costume'
  resourceId: string
  name: string
  costume?: string
  start: string // YYYY-MM-DD, a game day
  end: string // the last game day of the banner, included
}

// The NIKKE banners running on a game day. Windows overlap, so there can be several.
export const liveOn = (banners: Banner[], date: string): Banner[] =>
  banners.filter((b) => b.kind === 'nikke' && b.start <= date && date <= b.end)

// Running and announced banners of both kinds, running ones first, then by start. Past ones are dropped.
export const comingUp = (banners: Banner[], today: string): Banner[] =>
  banners
    .filter((b) => b.end >= today)
    .sort(
      (a, b) =>
        Number(b.start <= today) - Number(a.start <= today) ||
        a.start.localeCompare(b.start) ||
        a.name.localeCompare(b.name),
    )

// The art for a banner card: a costume banner uses the costume's own image when the sheet already has
// that costume (matched on NIKKE and costume name), else the NIKKE's icon, as a character banner does.
export function bannerImage(b: Banner, costumes: Costume[]): string | null {
  const same = (x: string, y?: string) => x.trim().toLowerCase() === (y ?? '').trim().toLowerCase()
  const costume =
    b.kind === 'costume'
      ? costumes.find((c) => same(c.nikke, b.name) && same(c.costumeName, b.costume))
      : undefined
  return (costume && costumeImage(costume.image)) || nikkeIcon(b.resourceId)
}

// "live", or how long until the banner starts.
export function bannerTag(b: Banner, today: string): string {
  if (b.start <= today) return 'live'
  const n = daysBetween(today, b.start)
  return n === 1 ? 'starts tomorrow' : `starts in ${n} days`
}

// banners.json is committed with the site. Any failure (missing file, bad JSON) is no banners, so the
// form never waits on it and the picker stays unlocked.
export async function readBanners(get: typeof fetch = fetch): Promise<Banner[]> {
  try {
    const res = await get(`${import.meta.env.BASE_URL}banners.json`)
    if (!res.ok) return []
    const rows: unknown = await res.json()
    return Array.isArray(rows) ? (rows as Banner[]) : []
  } catch {
    return []
  }
}
