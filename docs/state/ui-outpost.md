# Outpost page (`/journal/outpost`)

Read-only calculator for the passive-resource boxes (1H, 2H, 4H, 8H, 12H, 24H). It writes nothing to
the sheet. Code: `ui/src/pages/Outpost.vue`, `ui/src/services/outpost/outpost.ts`.

- Rates come from the `Metadata` tab, columns `A:D` (`level`, `credits_min`, `data_min`,
  `dust_min`): base per-minute rates by outpost level, sheet formulas over the game table in
  `L:W`. Row 1 is a title and the headers are on row 2, so `readRates` finds the row whose first
  cell is `level` and checks the four headers verbatim. Levels 1-800 are filled (701-800 were
  added by hand on 2026-12-03 from allyourbase.gg's Outpost calculator).
- The level is the newest non-empty `Profile.outpostLevel`, with an override field on the page.
- Tactics Academy is fixed at maxed: ×1.6 credits, ×1.45 battle data, ×1.45 core dust (`MAXED`). The
  research can't be undone in game, so it isn't read from the sheet.
- One box is `floor(perMin × mod × 60 × hours)`, rounded per box like BoxCalc's `ROUNDDOWN`, then
  × count. The test pins BoxCalc's level-700 figures. Checked in game at level 747: a 24H core dust
  box gives 2915, the same as the page.
- The six counts are kept in `localStorage` (`shiniri.outpost.counts`), per device. They are a
  scratchpad, not logged data.
- Not here: goal level and synchro cost (BoxCalc still has them). Planned as a separate page.
- Mock mode seeds `Metadata` and a Profile `outpostLevel` of 747.
