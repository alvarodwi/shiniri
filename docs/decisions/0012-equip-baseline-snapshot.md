# 0012 Equip haul starts from a hand-counted baseline

## Context

`EquipCompare` `haul` only counts `Gear` rows, so pieces owned before logging started show as negative
`unused`. The owner can read the real counts in the game.

## Decision

- A hand-made journal-sheet tab, `EquipBaseline`, holds the counts at one `asOf` date: `inventory` (game
  inventory, T9 only, since T10 is a worn evolved T9 and never in the inventory) and `worn` (that day's
  `EquipCompare` `equipped`, copied as values).
- `haul` = baseline + `Gear` rows dated after `asOf` − `Furnace` sacrifices dated after `asOf`. It
  assumes nothing was lost except `Furnace` sacrifices.
- `EquipBaseline` `unrecorded` shows the pieces that predate logging: the count minus the logged net by
  `asOf`. A negative row means a loss or a wrong row.
- Sheet-only: no UI or CLI change. Nothing writes the tab.

## Rejected

- A typed per-row offset: the owner would compute it by hand.
- One `owned` column: the owner would add inventory and worn by hand.
- Counting all `Gear` rows on top of the baseline: logged pieces would count twice.

## Result

First baseline, `asOf` 2026-12-02: `unrecorded` totals 128, no negative row. Its first run showed -30 on the
Abnormal rows, because `EquipLog` skipped level-1 NIKKEs; `watch` now logs them.
