# 04: Outpost and Modes

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Outpost page with its three tabs, and the Modes page with its two.

## Decisions

- `outpost.test.ts`, `levelUpSim.test.ts`, `pace.test.ts` and `simulate.test.ts` cover the calculations. Check that the pages pass on
  the right input and show the result.
- Test `LevelUpSim` and `LevelChart` directly for their other branches.
- Reading boxes from a screenshot needs fake pixels. If 03 isn't done yet, add the image fakes to `src/testing/` here, as 03
  describes them. `readCases.test.ts` shows how to load a real shot.
- Set the date in tests of pace and dates, and put it back afterwards.

## Files to cover

- `pages/`: `OutpostPage`, `ModesPage`, `ModesProgressPage`, `ModesSimPage`
- `components/outpost/`: all four
- `components/level/`: both
- `components/modes/ModesStale.vue`
- `services/outpost/outpost.ts`: the reads and writes of `localStorage`

## Acceptance

- [ ] Boxes: counts change the total, are remembered, and can be cleared and brought back.
- [ ] Boxes read from a screenshot, with the note about what was read.
- [ ] The Level-up sim, with a goal within reach and one that isn't.
- [ ] A level saved from the Level tab, with the rows that landed, and the chart after it. A save that fails.
- [ ] An old Level bookmark opens its tab once and leaves the address clean.
- [ ] Modes: progress and simulator, changing the molds wanted, and the note on stale data.
- [ ] A failed load on each page, and trying again where the page offers it.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
