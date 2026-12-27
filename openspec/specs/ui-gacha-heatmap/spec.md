# Heatmap (`/stats/heatmap`)

## Purpose

The Heatmap page (`/stats/heatmap`): a calendar of every pull or mold day and a weekday summary, to see which weekday is "lucky". A Pulls/Molds toggle switches the view. Read-only: no sheet change, no write.

## Requirements

### Requirement: What a day counts

A day SHALL sum the rows on its game day, with Perfect molds left out.

#### Scenario: Undated row

- **WHEN** a row has no date
- **THEN** it is left out

#### Scenario: View switched

- **WHEN** the viewer switches to Molds
- **THEN** the figures change without a new read

### Requirement: Filters

A filter SHALL narrow the rows before the days, weekdays and overall rate are built.

#### Scenario: HQ picked

- **WHEN** Molds is filtered to HQ
- **THEN** the tones are judged against HQ's own rate

### Requirement: Luckiest day

A weekday SHALL win only with enough pulls, another weekday to compare with, and a rate above the overall one.

`best` needs `LIMITS[kind].minWeekday` on that weekday (100 pulls, or 30 opens), at least two
weekdays past it, and a `diff` above 0: it must beat the overall rate (Molds: the odds), else
`best` is null. A tie lists every tied weekday. Pulls compare rates exactly by cross-multiplying; Molds compare `diff` and tie within
1e-9, because the expected SSR is fractional.

#### Scenario: Too few pulls

- **WHEN** only one weekday has 100 pulls
- **THEN** no winner is named

#### Scenario: Tie

- **WHEN** two weekdays share the best rate
- **THEN** both are named

### Requirement: Readable without colour

Colour MUST never carry meaning alone.

Colour never carries meaning alone: each cell is a button whose label has the counts. A mold cell
reads `Mon 3 Dec 2026 · 12 molds · 8 SSR · 6.1 expected · +1.9`.

Full colour: 100 pulls, or 10 opens (the owner opens molds in sessions of about 10, a few a week).

#### Scenario: Screen reader

- **WHEN** a cell gets focus
- **THEN** its label gives the date and counts

## Notes

### Detail: What a day counts

Pulls: `Social`, `Event`, `Ordinary` (`date`, `pulls`, `totalSsr`). A day is the sum over the three
tabs placed on that game day (`cellGameDay`).

Molds: `Mold` (`date`, `moldType`, `pulls`, `totalSsr`). Plain molds only: Perfect molds always hit,
and a `moldType` with no entry in `ODDS` is skipped. Each row adds `pulls * odds / 100` to the
day's `expected` SSR. `ODDS` lives in `services/molds/moldRows.ts`, shared with the Facts engine
(`moldFacts.ts`).

Blank or non-numeric `pulls`/`totalSsr` count as 0; undated rows are out of range.

One read serves both views (`READS`, through `readTabs` via `useStatsStore().load`), so the toggle recomputes from the cache. Exchange and Extra are not read.

### Detail: Filters

Filter: `buildHeatmap(..., kind, filter = 'all')`, `FILTERS[kind]` lists the choices. Pulls: All,
Social, Event or Ordinary (one source tab). Molds: All, HQ (HQ plus the retired Yellow, same
odds), Purple, or Manufacturer (Pilgrim, Elysion, Missilis, Tetra). Perfect molds stay out. It
narrows the rows before the days, weekday tallies, overall rate and `best` are built, so the
tones are judged against the filtered overall rate.

### Data

- Weekday is parsed from the `YYYY-MM-DD` string as UTC, Monday first. `buildHeatmap` still takes a range (`inRange`); the page passes `ANY_PERIOD`.

### Public surface

- `services/gachaHeatmap/heatmap.ts`: `buildHeatmap(cols, range, today, kind = 'pulls')` returns
  `days`, `overall`, `weekdays` (with `diff`), `best` and `grids` (one per year, newest first,
  Monday-first weeks as columns with blank cells around the year and after `today`, so the
  current year stops at today). `Day.pulls` is the count (molds
  opened in the Molds view); `expected` is set only by Molds. `diff` is rate minus overall (Pulls) or
  (SSR minus expected) per open (Molds). `cellTone(cell, overallRate, fullStrength)` gives hue (SSR above
  or below the cell's `expected`, else overall rate times its pulls) and strength
  (`min(pulls / fullStrength, 1)`). `LIMITS[kind]` holds the thresholds. `READS` is what it reads.
- `stores/gachaHeatmapStore.ts`: `show(api, now)` with `state` (loading, ready, empty, error) and
  `view` (`'pulls' | 'molds'`, default Pulls; kept while the app is open, reset on reload, like
  Report's period) and `filter` (default `'all'`;
  the page resets it when the view changes). It uses
  always All time (no period picker: a year left too many weekdays under the minimum; the year stepper only picks which grid shows) and reruns if the view or filter changes mid-read.
- `pages/GachaHeatmapPage.vue`: the view toggle, the filter toggle (Source or Mold type), a
  `SeasonStepper` (label Year) that steps one year's `StickyNote` at a time, newest first (the grid
  only; a year change clears the picked day; with one year it is a plain running head), and the
  weekday note, which still counts every year.
  - Grid: the Mon/Wed/Fri column sits outside the horizontal scroller, so it stays on screen. A
    swatch legend (`Less` green ramp `More`, `trails`, `even`) sits under the grid inside its note,
    with the full sentence for screen readers.
  - Picked day: kept as a date (`pickedDay`), so a view or filter change shows that date's figures
    from the new data, or clears it if the date is gone. A Molds day with no opens shows 0.0
    expected. Tapping it again clears it. It is marked with TapGroup's pencil underline drawn inside
    the cell (rows are 2px apart) and `aria-pressed`.
  - Keyboard: the grid is one tab stop (roving `tabindex`: last focused day, else the picked one,
    else today). ↑↓ move a day, ←→ a week; arrows move focus only (Enter or Space picks) and stop
    at the year's first day and at today.
  - Weekday note, three cases: a winner (`best`) is "Luckiest day" on mint. Two or more weekdays past
    the cutoff with no winner: "No weekday beats the rate yet" ("odds" in Molds), blue, with the
    rows. Fewer than two: "Too few pulls to call a lucky day" plus one line ("Most so far: Thu, 64
    of 100 pulls", or "Only Thu has 100 pulls so far"), blue, no rows. Every case shows the
    `Overall` line in the rows' shape, the baseline they are measured against. A row under the
    cutoff reads "under 100 pulls" (or "under 30 molds").
  - Error: Facts' block (`role="alert"`, tape Retry). Title carries a 🗓️ sticker.

### Other rules

- Shortcut: strength is the count only, not a significance test.
- Tap targets stay 28px with 2px gaps, like GitHub's grid on a phone: there is no room for a larger
  hit area without overlapping the next day. A mis-tap is cheap: the note names the day and the
  underline shows which one was hit. (Critique F14, closed as won't-fix.)
- The route was never released under its old name (`/stats/pulls-heatmap`), so there is no redirect.
