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
    .sort((a, b) => a.localeCompare(b))
    .reverse()

export const monthsOf = (
  entries: readonly NewsEntry[],
  kind: NewsKind | '',
  year: string,
): string[] =>
  [...new Set(filterNews(entries, { kind, year, month: '' }).map((e) => e.date.slice(5, 7)))].sort(
    (a, b) => a.localeCompare(b),
  )

// The game's site spaces some notes with &nbsp; (unbreakable lines) and pads them with blank lines, writes fine print as "\* " lines, and
// marks sections as plain "1. Name" / "1.1 Name" lines (patch notes) or a bold line (developer
// notes). Drop the padding and the leading title (the page shows it), set the fine print as one
// quoted block (its circled-numeral rules indented under it), and make short section lines
// headings; long or punctuated ones are real list items and stay.
export const tidyNote = (md: string, kind: NewsKind): string => {
  const out = md
    .replace(/^\s*# .*\n?/, '')
    .replace(/\u00a0/g, ' ')
    .replace(/^[ \t]+$/gm, '')
    .replace(/^\\\* /gm, '> ')
    .replace(/^([\u2460-\u2473]) /gm, '> - $1 ')
    .replace(/^(> .*)\n\n(?=> )/gm, '$1\n>\n') // blank lines between them keep one block
  if (kind === 'dev')
    return out.replace(
      /^\*\*(.{1,80}?)\*\*[ \t]*$/gm,
      (_, t: string) => `#### ${t.replace(/\*\*/g, '')}`,
    )
  const head = (level: string) => (line: string, n: string, t: string) =>
    /[.:]$/.test(t) ? line : `${level} ${n} ${t}`
  return out
    .replace(/^(\d+\.\d+) (.{1,60}?)[ \t]*$/gm, head('#####'))
    .replace(/^(\d+\.) (.{1,60}?)[ \t]*$/gm, head('####'))
    .replace(/^(\d{1,2}\.\d{1,2}) (?=[A-Z])/gm, '**$1** ') // a long numbered item keeps its number as the anchor
}
