# UI: Raid Rush (Rush tab of `/journal/raid`)

## Purpose

A read-only recap of one calendar year of Solo Raid, from 2026 on (the year Raid Rush came out).
It reads the SoloRaid rows the Solo tab loads. It writes nothing and reads no extra tab.

## Requirements

### Requirement: Year choice

The page SHALL open on the latest year with a ranked season, from 2026 on.

Opening year (`rushYear`): the latest year with a ranked season, else the latest year. A
January with only a pending season still opens on last year. The stepper (`SeasonStepper`,
`label="Year"`) offers only years that have data. The pick is a local ref, kept across tab switches
by `KeepAlive` and reset on reload, on purpose so the opening rule stays in charge.

#### Scenario: New year, no rank yet

- **WHEN** January has only a pending season
- **THEN** the page opens on last year

### Requirement: Best rank

Any placement SHALL beat any percentage, and a lower percentage SHALL beat a higher one.

Best rank: any placement beats any %, then the lower %. Ties go to the later season. Seasons with a
blank or unreadable rank don't count (`bestSeason`).

#### Scenario: Tie

- **WHEN** two seasons have the same best rank
- **THEN** the later one is shown

### Requirement: Raid Rush total

The total SHALL add up the year's highest damage per weakness.

Raid Rush total (`rushTotal`): each weakness's highest damage of the year, added up. Seasons with no
weakness, a weakness outside `WEAKNESSES` or null damage are skipped, and an alert names a season with an unknown weakness
(`unknownWeakness`). The note lists all five
`WEAKNESSES`, and one with no season shows "not fought this year". The note is hidden when the
total is 0.

#### Scenario: Weakness not fought

- **WHEN** no season had a weakness
- **THEN** it reads "not fought this year"

### Requirement: Unreadable seasons are named

A season whose month can't be read SHALL be named in an alert.

A season whose month can't be read belongs to no year. The page names it in an alert under the
stepper instead of dropping it silently.

#### Scenario: Bad date cell

- **WHEN** a season's date is unreadable
- **THEN** an alert names it and no year counts it

### Requirement: Failed reads keep what is shown

A failed reload SHALL keep the records already shown.

A failed read with no records shows the error and a `.btn-tape` retry. A failed reload over
records already shown keeps them, with an alert saying they are the last read. A failed or refused save on Solo is
no failed read (`reread` without `refused`).

#### Scenario: Reload fails

- **WHEN** records are on screen and a reload fails
- **THEN** they stay, with an alert that they are the last read

### Requirement: Page order

The page SHALL show the best rank, the total, the chart, then the seasons newest first.

#### Scenario: Open a season

- **WHEN** a season line is tapped
- **THEN** the Solo tab opens on that season

## Notes

### Detail: Page order

Page order:

1. A yellow headline note: rank in Zen Old Mincho, a Klee One remark, the boss as a die-cut
   sticker tilted per year. A year with no rank yet shows "no rank yet this year".
2. The Raid Rush total note.
3. The chart note: frame-tier guides at `FRAME_CUTOFFS`. Placements are ringed and labelled `#n`, and
   a % point with no ranked neighbour is labelled with its rank. A blank rank breaks the line.
4. A "Seasons" contents list on the paper, newest first: a pastel season sticker, the boss, dotted
   leaders to the rank ("no rank yet" when blank), then weakness icon · month · damage. Each line
   is a button that opens the season in Solo.

### Public surface

- Page: `ui/src/pages/RaidRushPage.vue`, the Rush tab rendered by `ui/src/pages/RaidPage.vue` (`?view=rush`
  opens it, see `ui-navigation/spec.md`). It emits `open(season)`, and `RaidPage.vue` answers by switching to Solo
  with that season picked (`SoloRaidPage.vue` `focus` prop, a new object each time so re-opening the
  same season still steps).
- Logic: `ui/src/services/soloRaid/rush.ts`, tested in `rush.test.ts`:
  - `rushYears`: seasons by year, from `RUSH_FIRST_YEAR`, oldest first.
  - `rushYear`: the year the page opens on.
  - `unreadableSeasons`: seasons whose month can't be read.
  - `bestSeason`.
  - `rushTotal`: the Raid Rush total.
- Shared with Solo and the Solo Raid facts, in `ui/src/services/soloRaid/soloRaidRows.ts`
  (tested in `soloRaidRows.test.ts`): `frameTier`, `rankScore` (the best-rank order), `showRank`.
- Chart: `ui/src/components/soloRaid/RushChart.vue`, a hand-inked SVG like `LevelChart`, with no library.

### Other rules

- Data comes from `useSoloRaidStore().records`: each carries `month` (YYYY-MM from the unformatted date cell, null when unreadable), `damage` as a number and `rank` parsed, each null when blank or unreadable (`toRecords`). The page loads them itself when it
  is opened first. It is never `cachedSheetsApi` (ADR 0018): the same read sets Solo's next season.

### Gotchas

- The boss sticker overhang is capped at `right: -10px` inside the 16px gutter, and the page root
  clips `overflow-x`, so the tilt never makes the phone page scroll sideways.
- The sticker keyline uses `var(--keyline)` (cream at night), as `RecapLine.vue` does.

### Known gaps

- Raid Rush itself is not logged. The total is computed from Solo Raid rows only.
- Mock data has one year, so the stepper is only exercised by tests.
