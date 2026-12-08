# Recap: what changed this week and this month

Status: ready-for-agent

Branch: `feat/recap`, cut from `develop`. UI only. Read-only on the sheet: no contract change, no manual
sheet step, nothing for the real sheet before release.

## Problem Statement

I log NIKKE progress into the sheet every day, but I can't see at a glance what I gained lately. The
Stats report answers this per calendar year or all time, which is too coarse to tell whether last week
was a good one. The pinned facts that were meant to cover it are gone. I want to open the Journal and
see, in one place, how far my account moved in the last week and the last month: levels, stage
clears, recycle room, outpost, resources, and the modules and gear I collected.

## Solution

A read-only **Recap** page in the Journal group. It compares the latest daily `Profile` snapshot with
the snapshot a week earlier and a month earlier, and counts the modules and gear logged in between.
Two columns, Week and Month, each with the real dates it spans. Rows show the current value and the
change; rows with no change are hidden. It is basic for now (notes and rows, no charts); the visual
design comes in a later pass. A Gacha counterpart gets its own spec later.

## User Stories

1. As the owner, I want a Recap page in the Journal nav, so that I can find my recent progress next to the forms I already use.
2. As the owner, I want the Recap last in the Journal group, so that the data-entry pages keep their places.
3. As the owner, I want the page to open without any input, so that I see the recap with one tap.
4. As the owner, I want a Week column and a Month column side by side, so that I can compare both without switching.
5. As the owner, I want the windows to be rolling 7 and 30 days, so that the early days of a calendar week or month never look empty.
6. As the owner, I want the windows to end at the latest `Profile` snapshot, so that the recap matches the data I actually have.
7. As the owner, I want an "as of" date on the page, so that I can tell when the CLI last logged.
8. As the owner, I want the recap never to compare against today, so that a few missed snapshot days don't make every change look like zero.
9. As the owner, I want each column header to show the real dates it spans, so that I know exactly what "week" means this time.
10. As the owner, I want the baseline to be the nearest snapshot on or before the window start, so that a missing day doesn't break the recap.
11. As the owner, I want a column with a longer span (because of a gap) to say so in its dates, so that I'm not misled about the period.
12. As the owner, I want a short history to be labelled "since <date>" using the first snapshot ever, so that I never see a made-up zero.
13. As the owner, I want the Month column to read "since 19 Nov" until 30 days of snapshots exist, so that it is honest about how little history there is.
14. As the owner, I want a message "Needs two daily snapshots" when fewer than two exist, so that an empty sheet doesn't show a broken page.
15. As the owner, I want my account level and its change, so that I see commander progress.
16. As the owner, I want my synchro level and its change, so that I see the number I care most about.
17. As the owner, I want both levels to come from the `Profile` snapshots, so that the recap matches the CLI's daily record.
18. As the owner, I want easy, normal and hard campaign progress as a from-to range (for example `50-30 → 50-36`), so that I see how far I advanced.
19. As the owner, I want tower progress as floors gained per tower (tribe, Elysion, Missilis, Tetra, Pilgrim), so that I see each climb.
20. As the owner, I want recycle room levels for personal, the four classes, the four manufacturers and abnormal, so that I see research progress.
21. As the owner, I want recycle rows shown only when they changed, so that nine lines don't fill my phone.
22. As the owner, I want my outpost level and its change, so that I see base progress.
23. As the owner, I want credits, battle data and core dust as current balance plus net change, so that I see my stockpile trend.
24. As the owner, I want net change labelled "net", so that I don't read a big spend as lost income.
25. As the owner, I want the modules I obtained from anomaly interception summed over the span, so that I see how many came in.
26. As the owner, I want gear pieces counted by source (Arms, Selection Box, Arms Furnace, anomaly drops), so that I see where gear came from.
27. As the owner, I want anomaly gear counted once, so that totals are not inflated by the same drop appearing in two tabs.
28. As the owner, I want modules and gear counted over the same dates as the level changes in that column, so that every number in a column covers one stretch.
29. As the owner, I want a section with no changes to say "No change", so that an empty section is clearly intentional.
30. As the owner, I want rows with no change hidden, so that the page shows only progress.
31. As the owner, I want raid numbers kept off this page, so that it stays about what I care about.
32. As the owner, I want a loading state while the sheet is read, so that I know it is working.
33. As the owner, I want a readable error and a retry when a read fails, so that a network blip doesn't strand me.
34. As the owner, I want the page to read only the tabs it needs, so that it stays quick and within the Sheets rate limits.
35. As the owner, I want the page to share the stats read cache, so that opening Recap after Facts or the Report doesn't re-read tabs.
36. As the owner, I want the page to work on a phone first, so that I can check it anywhere.
37. As the owner, I want nothing written to the sheet, so that the recap can never alter my data.
38. As the owner, I want the Recap to appear in mock mode with fixture data, so that I can review the page without touching the real sheet.
39. As the maintainer, I want the Recap defined as a term in the glossary and separate from the Report, so that the names stay unambiguous.
40. As the maintainer, I want the Recap's logic in one pure module with tests, so that the numbers can be checked without the UI.

## Implementation Decisions

- **Page and route**: a read-only Journal page at `/journal/recap`, listed last in the Journal nav group (after Raid). Nothing is written.
- **Sources**: `Profile` (daily snapshots, written by the CLI), `Anomaly` (modules) and `Gear` (gear pieces by source). `LevelLog` is not read; account and synchro level both come from `Profile` (`level`, `synchroLevel`). `Special` is not read. Raids are not included (they live in Facts).
- **Windows**: two columns, Week (7 days) and Month (30 days). Each is anchored on the latest `Profile` snapshot (its game day), never on today. The baseline for a column is the nearest snapshot on or before (latest − 7 or 30 days). If none exists, the baseline is the first snapshot ever and the column is labelled "since <date>". With fewer than two snapshots the page shows only "Needs two daily snapshots".
- **One span per column**: the column's span is baseline date to latest date. Modules and gear count `Anomaly` and `Gear` rows dated after the baseline date, up to and including the latest date, so every row in a column covers the same stretch. The header shows the actual dates (for example "Week · 3 to 10 Dec"), including when a gap makes the span longer than 7 or 30 days. The "as of" date shows the latest snapshot date.
- **Dates**: all row dates go through the existing game-day conversion used by the Facts engine, so WIB timestamps and plain dates both resolve to the game day.
- **Sections and rows** (a row is hidden when its change is 0; a section with nothing to show says "No change"):
  - Account: account level, synchro level (current value, change).
  - Stages: easy, normal and hard campaign as from-to stage names (campaign cells are stage-name text such as `50-36`); the five towers as floors gained (tower cells are numbers).
  - Recycle room and outpost: recycle personal, the four classes, the four manufacturers and abnormal (current level, change); outpost level.
  - Resources: credits, battle data, core dust as current balance plus net change, labelled "net". Net change is a balance trend, not income, because spending lowers it.
  - Gear and modules: modules summed from `Anomaly`; gear pieces counted from `Gear` by source (Arms, Selection Box, Arms Furnace, and the anomaly source). Anomaly gear is only counted via `Gear`, which already holds every anomaly drop under its own source, so it is not counted from `Anomaly` as well.
- **A snapshot cell that is blank** (the CLI leaves a cell empty when the API omits a field) is not a value: a row whose baseline or latest cell is blank is left out, never read as 0.
- **A new pure module** (`services/recap/`) owns the logic: it takes the loader's column shape for the three tabs and returns a structured Recap (the sections, rows, the two spans, the as-of date, and the empty state). It does not use the report's `GroupDef` and engine: those compute facts for a calendar period and return display strings, while the Recap compares values at two snapshots and counts rows over a span.
- **Reading**: the page reads the three tabs through the existing Facts loader and shares its cache, with one read at a time as the report store does. A small store (or the page) holds loading, error and the computed Recap; retry re-reads after a failure.
- **Styling**: basic for now. One note per section using the existing paperback components, rows with the current value and the two changes, no charts. A later design pass restyles it; the model the module returns is the contract between logic and look, so that pass shouldn't need logic changes.
- **Glossary**: add **Recap** (the Journal page of rolling 7- and 30-day changes since the last `Profile` snapshot) and remove "recap" from the Report's `_Avoid_` line.
- **Mock mode**: the mock fixtures must carry enough `Profile`, `Anomaly` and `Gear` rows to show every section and both columns, including at least one unchanged row and one source split.
- **Docs to update when it ships**: a new state doc for the Recap, the navigation state doc (Journal group and routes), and the glossary. The Gacha counterpart gets its own spec and branch.

## Testing Decisions

- **What makes a good test here**: call the one public function with fixture sheet rows and assert on the returned Recap (what the owner would see). Do not test intermediate helpers, store internals or rendering.
- **Seam**: one, the pure Recap function. The page, store wiring and nav are verified by hand in mock mode, as `ui/CLAUDE.md` says for UI.
- **Cases to cover**:
  - Baseline is the nearest earlier snapshot; a missing exact day falls back to the earlier one, and the span is longer.
  - No earlier snapshot: first snapshot is the baseline and the column is labelled "since <date>".
  - Fewer than two snapshots gives the empty state.
  - Anchor is the latest snapshot, not today (a stale sheet still gives a recap).
  - Level changes, campaign from-to, tower floors, recycle changes and outpost change.
  - Unchanged rows are hidden; an all-unchanged section is "No change".
  - Blank snapshot cells are left out, not read as 0.
  - Resource net change, including a negative one.
  - Modules summed from `Anomaly` over the span, with the boundary rule (after the baseline date, up to and including the latest).
  - Gear counted by source from `Gear`, with anomaly drops counted once.
  - Mixed date formats (plain date and WIB timestamp) land on the right game day.
  - Week and Month computed together share the anchor but not the baseline.
- **Prior art**: `levelFacts.test.ts` and the other fact tests (fixture columns in, answer out), and the report's `groups.test.ts` for checking that every row references real data.
- **Checks before commit**: the usual `yarn format && yarn lint && yarn check && yarn typecheck && yarn build && yarn test` from `ui/`, and a manual pass in mock mode (`#/journal/recap`) at phone width.

## Out of Scope

- The Gacha recap (its own spec later).
- Raid numbers (they belong in Facts).
- Charts or sparklines in v1, and the final visual design (a later design pass).
- Calendar weeks or months, a period picker, or any range beyond 7 and 30 days.
- Income or spend breakdowns for resources (net change only).
- `LevelLog` and `Special` data.
- Any write to the sheet, any change to the CLI or the sheet contract, and any server-side or local copy of data.
- Bringing back pinned facts or any pin mechanism.

## Further Notes

- `Profile` history starts on 2026-11-19, so the Month column will read "since 19 Nov" until about 19 Dec 2026.
- The CLI only writes a `Profile` row once the day's daily is finished or at the 02:59 check, so snapshots can have gaps; the baseline rule exists for that.
- Campaign values are stage-name text, so a "change" is a from-to range and not a number.
- Naming: the archived plan `2026-12-03-pins-and-recap.md` used "recap" for a dropped yearly wrap-up; that idea is unrelated. The CLI also has an unrelated `recap` command for union raids.
