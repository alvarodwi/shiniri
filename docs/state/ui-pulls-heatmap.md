# Pull Heatmap (`/stats/pulls-heatmap`)

A calendar of every pull day (GitHub style) and a weekday summary, to see which weekday is "lucky".
Read-only: no sheet change, no write.

## Data

- Reads `Social`, `Event`, `Ordinary` (`date`, `pulls`, `totalSsr`) through the shared facts loader
  (`createLoader`, via `useStatsStore().load`). Mold, Exchange and Extra are not read.
- A day is the sum over the three tabs placed on that game day (`cellGameDay`). Weekday is parsed from
  the `YYYY-MM-DD` string as UTC, Monday first. Period filtering is `inRange`.
- Blank or non-numeric `pulls`/`totalSsr` count as 0; undated rows are out of range.

## Public surface

- `services/pullsHeatmap/heatmap.ts`: `buildHeatmap(cols, range, today)` returns `days`, `overall`,
  `weekdays` (with `diff` from overall), `best` and `grids` (one per year, newest first, Monday-first
  weeks as columns with blank cells around the year). `cellTone` gives hue (better or worse than
  overall) and strength (`min(pulls / FULL_STRENGTH_PULLS, 1)`). `READS` is what the loader reads.
- `stores/pullsHeatmapStore.ts`: `show(api, now)` with `state` (loading, ready, empty, error). It uses
  `reportStore.period` (All time or a year) and reruns if the period changes mid-read.
- `pages/PullsHeatmap.vue`: period picker, a `StickyNote` per year, a weekday note.

## Invariants

- `best` needs at least `MIN_WEEKDAY_PULLS` (100) pulls on that weekday; a tie lists every tied weekday.
- Shortcut: strength is pull count only, not a significance test.
- Colour never carries meaning alone: each cell is a button whose label has the counts.
