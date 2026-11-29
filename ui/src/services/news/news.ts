export type NewsKind = 'patch' | 'dev'
export type NewsEntry = {
  id: string
  title: string
  kind: NewsKind
  date: string // YYYY-MM-DD: the update date, or the first of a developer note's month
  published: string // ISO timestamp
}
export type NewsFilter = { kind: NewsKind | ''; year: string; month: string }

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

// Newest first: by date, then by publish time.
export const sortNews = (entries: readonly NewsEntry[]): NewsEntry[] =>
  [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.published.localeCompare(a.published),
  )

export const filterNews = (entries: readonly NewsEntry[], f: NewsFilter): NewsEntry[] =>
  entries.filter(
    (e) =>
      (!f.kind || e.kind === f.kind) &&
      (!f.year || e.date.startsWith(f.year)) &&
      (!f.month || e.date.slice(5, 7) === f.month),
  )

// Years (newest first) of the entries of this kind; months (01-12, oldest first) of the year.
export const yearsOf = (entries: readonly NewsEntry[], kind: NewsKind | ''): string[] =>
  [...new Set(filterNews(entries, { kind, year: '', month: '' }).map((e) => e.date.slice(0, 4)))]
    .sort()
    .reverse()

export const monthsOf = (
  entries: readonly NewsEntry[],
  kind: NewsKind | '',
  year: string,
): string[] =>
  [...new Set(filterNews(entries, { kind, year, month: '' }).map((e) => e.date.slice(5, 7)))].sort()
