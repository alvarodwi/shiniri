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
