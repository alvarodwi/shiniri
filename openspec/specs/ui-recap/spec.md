# UI Recap

## Purpose

`/stats/recap`, Journal tab (`pages/RecapJournalPage.vue`): a read-only page showing what the account gained
over the last 7 and 30 days, from the daily `Profile` snapshots the CLI writes. Nothing is written. Paths
are under `ui/src/`.

## Requirements

### Requirement: Anchored on the latest snapshot

Week and Month SHALL end at the latest `Profile` snapshot, never at today.

Both columns anchor on the latest `Profile` snapshot, never on today. The baseline is the nearest
snapshot on or before latest minus 7 or 30 days; with none, the first snapshot. The span always names
both real dates ("20 Nov 2026 to 15 Dec 2026"), so a short history or a gap shows in the dates.

#### Scenario: Gap in snapshots

- **WHEN** there is no snapshot exactly 7 days back
- **THEN** the nearest earlier one is the baseline and the span names both real dates

#### Scenario: One snapshot

- **WHEN** fewer than two snapshots exist
- **THEN** the page says "Needs two daily snapshots"

### Requirement: Headline

The headline SHALL be the tower floors gained over all five towers.

`floors` (the headline) sums floors gained over all five towers; a blank end on either side adds 0.

#### Scenario: Blank tower cell

- **WHEN** one end of a tower is blank
- **THEN** that tower adds 0

### Requirement: Counted rows

Modules and gear SHALL be counted from rows dated after the baseline day up to the latest day.

Modules (`Anomaly`) and gear (`Gear`, by source) count rows dated after the baseline day up to and
including the latest day, so a column covers one stretch. Anomaly gear is counted only via `Gear`.
Dates go through the Facts game-day conversion.

#### Scenario: Baseline day

- **WHEN** a gear row is dated on the baseline day
- **THEN** it is not counted

### Requirement: Hidden rows

A row SHALL be hidden when nothing changed or an end is blank.

#### Scenario: Blank cell

- **WHEN** the baseline cell is blank
- **THEN** the row is hidden, not read as 0

#### Scenario: Empty section

- **WHEN** no row in the levels section changed
- **THEN** it says "No change"

## Notes

### Detail: Hidden rows

A row is hidden when its change is 0, or when a baseline or latest cell is blank (never read as 0).
An empty section says "No change", except Gear and modules (it counts events), which says "None".
Campaigns show a stage range; towers show floors gained with the unit `floors` (`floor` for one); levels and resources
show the signed change and "now X". Recycle rows are labelled by console alone ("Personal"), since the
section title says Recycle room.

Signed changes use `formatSignedShort` (`services/stats/format.ts`): a true minus (U+2212, also in
`formatSigned` app-wide) and a short form ("+12.2M") from 8 digits up.

### Public surface

- Page: `pages/RecapPage.vue` wraps the Journal and Gacha tabs (`ChapterTabs`) and owns the span: one `period`
  ref passed down as `v-model:period`, so Week or Month stays picked across both tabs. Each tab shows its
  own Week | Month `TapGroup`, which picks the column the one `StickyNote` shows. Route in
  `router/index.ts`.
- Logic: `services/recap/recap.ts#recap` takes the read columns for `RECAP_READS` and returns
  `{ asOf, columns: [Week, Month] }`, or `null` when fewer than two snapshots exist (page says "Needs two
  daily snapshots"). Each column is `{ title, span, floors, sections }`; a row is
  `{ label, value, change, unit? }`. Tests: `services/recap/recap.test.ts`.
- Shared helpers (`snapshots`, `period`) live in `services/recap/period.ts`, rows come from
  `datedRows` (`services/sheets/tabReader.ts`); `ui-gacha-recap/spec.md`
  uses them too.
- Store: `stores/recapStore.ts` reads the three tabs through `useStatsStore().load` and shares the stats read
  cache (`useStatsStore`). Loading, error and ready states; the error shows the read's message and a
  Retry tape.

### Other rules

- Raids, `LevelLog` and `Special` are not read.

### Look

- The headline is the column's tower floors in Zen Old Mincho at 6rem, with "floors, <span>" in the Klee One
  remark. It counts up over 700ms when a note is pressed on (`watch(total)`) and shows at once under
  `prefers-reduced-motion`. A column with no changed row says "A quiet week." instead.
- Rows are the shared `RecapLine` (also the Gacha recap). Each section's list is a grid whose rows are
  subgrids, so the figure column is shared and labels keep one left edge; no ruled lines. The change is
  2.25rem (1.25rem when the numeral is longer than 7 characters), the unit sits small beside it.
- Game art (`ROW_ART` by row label; `Art`, `white`, `color` in `services/art/art.ts`) overhangs the note
  edge by 14px: colour art 3.5rem with a keyline, inked glyphs (`GearGlyph`, tower rows) 2.5rem. A row with art
  pads its label so it wraps before the sticker. `RecapPage.vue` clips `overflow-x` so tilted art never makes
  the page pan. Section titles have no icon. DESIGN.md, The Ledger Rule.

### Gotchas

- `Profile` history starts 2026-11-19, so Month starts on 19 Nov until about 19 Dec 2026.
- The shared figure column is as wide as a section's widest figure, so long labels wrap to two or three
  lines at 390px (Gacha's "Advanced recruit vouchers spent").

### Known gaps

- No calendar periods or other ranges. The Gacha side is `ui-gacha-recap/spec.md`.
