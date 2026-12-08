# Pull Heatmap

Status: ready-for-agent
Branch: `feat/pulls-heatmap` (from `develop`)

A superstitious "which day of the week is lucky" page: a GitHub-style calendar of every pull day,
coloured by that day's SSR rate, plus a weekday summary. Owner knows the result is skewed (most pulls
are on Thursday and Friday); the page shows the counts so the skew is visible, not hidden.

No sheet change, no CLI change, no write. Contract untouched. No manual sheet step.

## Page

- Route `/stats/pulls-heatmap`, title "Pull Heatmap", `pages/PullsHeatmap.vue`. Static route, declared
  before `/stats/:group` in `router/index.ts` (like `/stats/random`).
- Linked from the Stats nav group beside Report and Random facts. Not a card on the `/stats` overview.
- Reuses `PeriodPicker.vue` and the report store's period (All time, or a year; default the current
  year, kept while the app stays open). Same look as the report: paperback, `StickyNote`s.
- Phone-first. The calendar scrolls sideways, newest weeks at the right (scrolled to the end on open).

## Data

- Sources: `Social`, `Event`, `Ordinary` (`SOCIAL_TAB`, `EVENT_TAB`, `ORDINARY_TAB`). `Mold` is left out
  (not a pull-for-SSR source, same as the facts about chance). Exchange and Extra are not read.
- Per row: `date`, `pulls`, `totalSsr`. A day's pulls and SSRs are the sums over all rows of the three
  tabs placed on that game day.
- Day placement is the game day (`cellGameDay` in `services/stats/rules.ts`), never the WIB calendar day
  and never the device clock. Weekday comes from the game-day string parsed as UTC (`YYYY-MM-DD`), so
  the device timezone cannot shift it. Weeks start on Monday.
- SSR rate = SSRs ÷ pulls. Overall rate = the same over the whole period. Blank or non-numeric
  `pulls`/`totalSsr` cells are skipped like the other report lines; a row whose date is not placeable
  is out of range.
- Period filtering uses `inRange` (`services/stats/ranges.ts`); do not compute ranges by hand.
- Reads go through the facts loader (`createLoader`, header-and-column batch reads, shared cache with
  Facts and the report). The page reads only the columns above.

## Pure logic: `services/pullsHeatmap/`

- `heatmap.ts` builds from `Columns`, the period `range` and `today`:
  - `days`: one entry per game day with pulls > 0: `{ day, pulls, ssr }`.
  - `overall`: `{ pulls, ssr, rate }`.
  - `weekdays`: 7 entries Monday to Sunday: `{ pulls, ssr, rate, diff }` (`diff` = rate − overall).
  - `best`: the weekday with the highest rate among those with at least `MIN_WEEKDAY_PULLS` pulls, or
    `null`. Ties: the earliest weekday wins and the tied ones are returned too, never written into a
    sentence as a single winner.
  - `grids`: the calendar layout, one grid per year in the period (All time: every year with a pull,
    newest first): weeks as columns, Monday-first weekday rows, blank cells before the first and after
    the last day of the year.
- Constants at the top of the file: `MIN_WEEKDAY_PULLS = 100`, `FULL_STRENGTH_PULLS = 100`.
- Cell colour (`cellTone`): hue is better or worse than the overall rate (equal is neutral). Strength
  is `min(pulls / FULL_STRENGTH_PULLS, 1)`, so a thin day stays pale and a big one is vivid. A day
  with no pulls is an empty cell. No overall rate (no pulls in the period) means no tones.
- Shortcut: strength uses pull count only, not a binomial test. Upgrade if the owner wants "significant"
  days marked.

## UI

- Period picker, then one `StickyNote` per year calendar (month labels on top, Mon/Wed/Fri on the left,
  like GitHub), then a weekday summary note.
- Each calendar cell shows nothing inside; tapping or hovering gives the day's counts
  ("Thu 3 Dec 2026 · 120 pulls · 3 SSR · 2.5%"). Tap must work on touch (focusable buttons, with an
  accessible name carrying the same text). Colour never carries the meaning alone: the counts are always
  reachable and the legend says "more pulls, stronger colour".
- Weekday summary: 7 rows Monday to Sunday with pulls, SSRs, rate and the difference from the overall
  rate (signed percentage points). A weekday under `MIN_WEEKDAY_PULLS` is marked "too few to tell"
  and cannot be the best day. The headline names the luckiest weekday only when `best` exists, else
  says "Too few pulls to call a lucky day". If the best day is tied, the headline lists them all.
- States: loading, error with Retry, and "Nothing logged" when the period has no pulls, like the
  report groups. Follow `GroupBody.vue` for the state handling.
- Store: a small `usePullsHeatmapStore` (or a function on `reportStore`) that loads the three tabs
  through `useStatsStore().load` and recomputes on a period change without a new read; a period change
  mid-read reruns, so no stale period shows (same rule as `reportStore`).

## Tests

- `heatmap.test.ts`: game-day placement across the midnight/reset boundary; weekday of a game day in a
  non-UTC test timezone; Monday-first grid with blank leading and trailing cells; leap year; All time
  stacks years newest first; weekday totals add up to the overall; `best` with a thin leader (null),
  a tie, and none; blank, text and unplaceable cells skipped; empty period.
- A store test for load, period change and the mid-read rerun.
- Route test or manual check that `/stats/pulls-heatmap` is not caught by `/stats/:group`.
- By hand on the mock server (`#/stats/pulls-heatmap`): add the three tabs' rows to `MOCK_SHEETS` if the
  mock lacks them, and check phone width, tap on a cell, year switch, All time and the empty state.

## Docs

- New `docs/state/ui-pulls-heatmap.md` (purpose, data rules above, public surface, invariants).
- Add it to the State docs list in the root `CLAUDE.md` and link it from `docs/state/ui-report.md`
  (nav group) and `ui-navigation.md` (routing).
- No ADR needed: no contract change and the rules follow ADR 0008 (computed in the client).

## Out of scope

- Dupes, overcore and the "cursed luck" measure (decided out; the historical log is incomplete).
- Chase win rate, per-source splits, an hour-of-day axis (pull rows carry a date only).
- Any statistical significance test, any server-side copy or cache of the data.
