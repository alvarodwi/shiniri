# Tasks

## 1. Pace maths

- [x] 1.1 In `pace.ts`, average over the whole log and drop the window; verify with `pace.test.ts`
- [x] 1.2 Floor `goalDate` with a float guard, and make `levelBy` its inverse; verify with tests for the sheet's dates (820 on 2026-12-18, 11.41 / 5 days a level: 821 on 2026-12-20, 841 on 2027-02-03, 1001 on 2028-02-04), for level to date and back, and for a whole number of days
- [x] 1.3 Drop the `backed` part and the `reach` parameter from `behind`; verify that its tests and the typecheck pass
- [x] 1.4 Update ADR 0024 for the dropped part-day and the whole-log average, and the Level-up pace, Level-up simulation and Behind schedule entries in `GLOSSARY.md`; verify that neither mentions rounding, 90 days or stock covering the gap

## 2. Goal and Pace notes

- [x] 2.1 In `levelUpSim.ts`, build the table rows, the header lines, the lookup row and the goal date line; verify with tests for last logged 820, 835, 840 and a hand-typed 837, and for each scenario of the spec delta
- [x] 2.2 In `LevelUpSim.vue`, render the Pace note as in `design.md`, with a real table, column headers and a label on both inputs, and remove the By date field and the stock line; verify with `LevelUpSim.test.ts`, including remembering and expiring the lookup value
- [x] 2.3 Show the goal date line in the goal note; verify with `LevelUpSim.test.ts`, including while the level log is loading
- [x] 2.4 Correct the `LevelChart.vue` comment that says its average matches the Pace note; verify by reading it
- [x] 2.5 Rewrite the Notes of `openspec/specs/ui-level-up-sim/spec.md` (Goal answer, Pace projections, Pace note, gotchas) and the ⏳ line in `openspec/specs/ui-outpost/spec.md`; verify that every path and symbol they name exists

## 3. Integration checks

- [x] 3.1 Run `bun run format` and `bun run check` from `ui/`; verify both pass
- [x] 3.2 Look at the Level-up sim at 360px and desktop width, light and dark; verify that nothing overflows and both inputs are at least 44px tall
- [x] 3.3 Compare the averages and dates with the owner's spreadsheet on the real log; verify that they match, or report the difference to the owner
