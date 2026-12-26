import { daysBetween } from '@/services/stats/rules'

export type Banner = {
  kind: 'nikke'
  resourceId: string
  name: string
  start: string // YYYY-MM-DD, a game day
  end: string // the last game day of the banner, included
}

// The NIKKE banners running on a game day. Windows overlap, so there can be several.
export const liveOn = (banners: Banner[], date: string): Banner[] =>
  banners.filter((b) => b.start <= date && date <= b.end)

// Running and announced banners, running ones first, then by start. Past ones are dropped.
export const comingUp = (banners: Banner[], today: string): Banner[] =>
  banners
    .filter((b) => b.end >= today)
    .sort(
      (a, b) =>
        Number(b.start <= today) - Number(a.start <= today) ||
        a.start.localeCompare(b.start) ||
        a.name.localeCompare(b.name),
    )

// How long a running banner has left, or how long until an announced one starts.
export function bannerTag(b: Banner, today: string): string {
  if (b.start <= today) {
    const left = daysBetween(today, b.end)
    return left === 0 ? 'last day today' : left === 1 ? 'ends tomorrow' : `ends in ${left} days`
  }
  const n = daysBetween(today, b.start)
  return n === 1 ? 'starts tomorrow' : `starts in ${n} days`
}

// banners.json is committed with the site, so a missing file or bad JSON is a failed read. It throws.
export async function fetchBanners(get: typeof fetch = fetch): Promise<Banner[]> {
  const res = await get(`${import.meta.env.BASE_URL}banners.json`)
  if (!res.ok) throw new Error(`banners.json: ${res.status}`)
  const rows: unknown = await res.json()
  if (!Array.isArray(rows)) throw new Error('banners.json is not a list.')
  return rows as Banner[]
}

// For the pull forms: any failure is no banners, so a form never waits on it and the picker stays unlocked.
export const readBanners = (get: typeof fetch = fetch): Promise<Banner[]> =>
  fetchBanners(get).catch(() => [])
