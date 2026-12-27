# UI report (Stats page)

## Purpose

The Stats report (`/stats`): one report period, nine groups of figures, each its own page. Vocabulary is in `GLOSSARY.md`, the why in ADR 0013. Nothing is written to the sheet.

## Requirements

### Requirement: Report period

The report SHALL cover one period, All time or a year from 2022 on, with the current year as default.

#### Scenario: Period changed

- **WHEN** the period changes on a section page
- **THEN** the loaded groups are computed again without a sheet read

### Requirement: Read one section at a time

The overview SHALL read only the hero figures, and a section SHALL be read when it is opened.

#### Scenario: Overview

- **WHEN** the viewer opens `/stats`
- **THEN** only the pull tabs and Spending are read

### Requirement: Figures come from quantities

Ranks, sums and shares SHALL use an answer's `quantity`, never its text.

#### Scenario: Missing quantity

- **WHEN** a bar, `top` or `'sum'` line has no quantity
- **THEN** the engine throws and the group test fails

### Requirement: Empty groups

A group SHALL read "Nothing logged" when every row is null or zero.

#### Scenario: Empty year

- **WHEN** nothing was logged in the year
- **THEN** the group says "Nothing logged"

## Notes

- Definitions: `ui/src/services/report/`, one file per group (`pulls`, `spending`, `roster`, `anomaly`, `special`, `gear`, `progress`, `raids`, `modes`) plus `hero.ts` (pulls, SSRs, SSR rate, daily cost; active pull days is a Pulls line) and `index.ts` (`GROUPS`, `HERO`). A group is blocks of lines (`types.ts`). A line names a fact (`fact`, `values`) or carries its own `run` (reads plus compute) where no fact reduces to a period value (pull counts by tab, copies by source, active pull days, the hero pull figures).
- Look (paperback, playful like Facts): each section has a pastel and an emoji (`REPORT_LOOK` in `services/stats/categoryLook.ts`, borrowing Facts' category looks where the names match; `HERO_EMOJI` for the four overview figures). The overview (titled Report) is four figure notes, then a hairline rule with a small "Sections" label, then the section notes in three columns (3×3 for the nine sections), each an emoji sticker over a centred title, linking to `/stats/:group`. A section page sets every block on a `StickyNote`, the first in the section's pastel and the rest in the next ones: rows are contents lines (label kept on one line, dotted leaders, the figure at the right, its sub-line in italic), a share is a pastel tape strip edged in note ink, and the total is set in the mincho under a highlighter swipe.
- A `run` line also takes `undated` (ignores the period, like Untracked first copies), `note` (its own muted sub-line, like SSRs owned "at start"), or `runRows` for a line that makes several rows (hard hits by level). Chases are split into won, rescued and failed that never overlap; the facts count rescued as part of failed, so failed here is the difference. Longest SSR wait, longest dry run and surprise packages are Event only, because the fact has no any-source option. `groups.test.ts` checks every line's fact id, values and `each` filter against the real options.
- `GroupBody.vue`'s `money()` still splits ` ($…)` off the value text to set the USD small. Layout only, but it is a text coupling: a money format change breaks the styling, not the maths.
- A line a fact can't reduce cleanly to a period value is cut or adjusted in the group file, not in the fact.
- The Stats nav group also links the Heatmap (`/stats/heatmap`, `ui-gacha-heatmap/spec.md`), which is always all time and does not use this store.

### Detail: Report period

`/stats` is the report: one report period (All time, or a year from 2022 to the current game year; default the current year, kept in the store while the app stays open), nine groups, each its own page. Vocabulary in `GLOSSARY.md`, the why in ADR 0013. Random facts (`/stats/random`, `ui-stats/spec.md`) share its nav group. Nothing is written to the sheet.

`ui/src/stores/reportStore.ts`: `useReportStore`. `open(id)`, called by each page, starts a new visit (`ui-stats/spec.md`) and drops the groups read before; `show(id)` loads a group once (an errored one reloads); `setPeriod` sets the loaded groups to `loading` at once, then recomputes them without a read; a period change mid-read reruns, so no stale period shows. It reuses `useStatsStore().load`, so the cache is shared with Facts.

### Detail: Read one section at a time

Pages: `/stats` (`pages/StatsPage.vue`) is the overview: period picker, the hero strip and a link per section; it reads only the hero (the pull tabs and Spending). `/stats/:group` (`pages/StatsGroupPage.vue`) reads that one section when opened (not by scroll). The period lives in the store, so it carries between them. `components/report/GroupBody.vue` renders a group's states and blocks; `PeriodPicker.vue` is the period select.

Rate limits: the store runs one group read at a time, and `readTabs` sends a group's header rows and then its columns as two `batchGet` requests per spreadsheet (`SheetsApi.batchGetValues`, optional so test fakes can omit it).

### Detail: Figures come from quantities

A line shows the fact's `.answer` string as its value (never the breakdown or its ties), and ranks, sums and shares by the answer's `quantity` (`Row.quantity`). A `run` returns the same `{ answer, quantity }` (`Said` in `types.ts`), usually through `count()` from `stats/rules.ts`. Nothing in `services/report/` reads numbers out of answer text. A bar, `top` or `'sum'` line whose answer has no quantity throws (`need` in `engine.ts`), so `groups.test.ts`, which computes every group, fails on it; `engine.test.ts` pins the throw.

Facts the report reads set `quantity`: every one in a bar, `top` or `'sum'` block, and every single figure that can answer zero, so an empty period still reads "Nothing logged" (`groups.test.ts` checks Anomaly, Special, Gear and Progress on an empty year). Money is its rupiah, a share its part count, not the percent. A single figure that never answers zero (a rank, a duration, `760 → 780`) has none.

### Detail: Empty groups

`engine.ts`: `computeGroup` loads each line's `reads` through the facts loader and asks the fact's own `compute` with the period as `range` (or `season` for union raid facts). A year adds the all-time value as a muted sub-line; a fact with no period filter is marked undated. `each` makes one row per option of a filter (`top` keeps the biggest N, the rest sum to Others). A bar block shows each row's share of the rows' sum; `total: 'sum'` or a line gives the total row. The engine writes Others and a `'sum'` total itself, with `formatCount`. A group reads "Nothing logged" when every row is null or has quantity 0 (`isNothing`); a text row without a quantity counts as something.
