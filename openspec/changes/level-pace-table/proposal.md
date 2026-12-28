# Proposal

Status: ready-for-agent

## Why

The Pace note is hard to read: its big date has no label, "3 behind pace" shows no basis, and the level every date counts from is never named. The owner's spreadsheet answers the same question with a table of upcoming levels, and that table is what they understand at a glance.

## What Changes

- The Pace note's body becomes a table of upcoming levels with their date and days from today, headed by the verdict, the last logged level and the average.
- Its last row (`#`) takes a level or a date and fills in the other. It replaces the By date field.
- The average runs over the whole level log instead of the last 90 days, and dates drop the part-day instead of rounding, both as the sheet does.
- The goal's date moves from the Pace note to the goal note.
- The "About N by now; your stock covers N" line goes: its number clashed with the reach line above it.

Out of scope: a fourth Outpost tab, and the sheet's From/To query (days taken between two logged levels).

No manual step on the sheet, and no change to the sheet contract. `cli/` is untouched.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-level-up-sim`: the average and rounding behind pace projections, the content of the Pace note, and the goal's date in the goal note.

## Impact

- `ui/src/services/outpost/pace.ts`, `ui/src/services/outpost/levelUpSim.ts`, `ui/src/components/outpost/LevelUpSim.vue` and their tests.
- A comment in `ui/src/components/level/LevelChart.vue` that says its average matches the Pace note.
- `GLOSSARY.md`, ADR 0024, and the Notes of `ui-level-up-sim` and `ui-outpost`.
