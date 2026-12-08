# Heatmap (`/stats/heatmap`)

A calendar of every pull (or mold) day (GitHub style) and a weekday summary, to see which weekday is
"lucky". A Pulls/Molds toggle (`TapGroup`) switches the view. Read-only: no sheet change, no write.

## Data

- One read serves both views (`READS`, through the shared facts loader `createLoader`, via
  `useStatsStore().load`), so the toggle recomputes from the cache. Exchange and Extra are not read.
- Pulls: `Social`, `Event`, `Ordinary` (`date`, `pulls`, `totalSsr`). A day is the sum over the three
  tabs placed on that game day (`cellGameDay`).
- Molds: `Mold` (`date`, `moldType`, `pulls`, `totalSsr`). Plain molds only: Perfect molds always hit,
  and a `moldType` with no entry in `ODDS` is skipped. Each row adds `pulls * odds / 100` to the
  day's `expected` SSR. `ODDS` lives in `services/molds/moldRows.ts`, shared with the Facts engine
  (`moldFacts.ts`).
- Filter: `buildHeatmap(..., kind, filter = 'all')`, `FILTERS[kind]` lists the choices. Pulls: All,
  Social, Event or Ordinary (one source tab). Molds: All, HQ (HQ plus the retired Yellow, same
  odds), Purple, or Manufacturer (Pilgrim, Elysion, Missilis, Tetra). Perfect molds stay out. It
  narrows the rows before the days, weekday tallies, overall rate and `best` are built, so the
  tones are judged against the filtered overall rate.
- Weekday is parsed from the `YYYY-MM-DD` string as UTC, Monday first. `buildHeatmap` still takes a range (`inRange`); the page passes `ANY_PERIOD`.
- Blank or non-numeric `pulls`/`totalSsr` count as 0; undated rows are out of range.

## Public surface

- `services/gachaHeatmap/heatmap.ts`: `buildHeatmap(cols, range, today, kind = 'pulls')` returns
  `days`, `overall`, `weekdays` (with `diff`), `best` and `grids` (one per year, newest first,
  Monday-first weeks as columns with blank cells around the year). `Day.pulls` is the count (molds
  opened in the Molds view); `expected` is set only by Molds. `diff` is rate minus overall (Pulls) or
  (SSR minus expected) per open (Molds). `cellTone(cell, overallRate, fullStrength)` gives hue (SSR above
  or below the cell's `expected`, else overall rate times its pulls) and strength
  (`min(pulls / fullStrength, 1)`). `LIMITS[kind]` holds the thresholds. `READS` is what the loader reads.
- `stores/gachaHeatmapStore.ts`: `show(api, now)` with `state` (loading, ready, empty, error) and
  `view` (`'pulls' | 'molds'`, default Pulls, not kept between visits) and `filter` (default `'all'`;
  the page resets it when the view changes). It uses
  always All time (no period picker: a year left too many weekdays under the minimum; the year stepper only picks which grid shows) and reruns if the view or filter changes mid-read.
- `pages/GachaHeatmap.vue`: the view toggle, the filter toggle (Source or Mold type), a `SeasonStepper` (label Year) that steps one year's `StickyNote` at a time, newest first (the grid only; a year change clears the picked day), and the weekday note, which still counts every year.

## Invariants

- `best` needs `LIMITS[kind].minWeekday` on that weekday: 100 pulls, or 30 opens. A tie lists every
  tied weekday. Pulls compare rates exactly by cross-multiplying; Molds compare `diff` and tie within
  1e-9, because the expected SSR is fractional.
- Full colour: 100 pulls, or 10 opens (the owner opens molds in sessions of about 10, a few a week).
- Shortcut: strength is the count only, not a significance test.
- Colour never carries meaning alone: each cell is a button whose label has the counts. A mold cell
  reads `Mon 3 Dec 2026 · 12 molds · 8 SSR · 6.1 expected · +1.9`.
- The route was never released under its old name (`/stats/pulls-heatmap`), so there is no redirect.
