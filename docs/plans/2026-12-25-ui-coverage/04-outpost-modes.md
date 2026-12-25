# 04: Outpost and Modes

Status: done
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

- [x] Boxes: counts change the total, are remembered, and can be cleared and brought back.
- [x] Boxes read from a screenshot, with the note about what was read.
- [x] The Level-up sim, with a goal within reach and one that isn't.
- [x] A level saved from the Level tab, with the rows that landed, and the chart after it. A save that fails.
- [x] An old Level bookmark opens its tab once and leaves the address clean.
- [x] Modes: progress and simulator, changing the molds wanted, and the note on stale data.
- [x] A failed load on each page, and trying again where the page offers it.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 100% of lines (448 of 448). The `.vue` files went from 74.34% to 78.95% (1,811 of 2,294).
- **Helper added:** `services/outpost/readCases.fixture.ts`: `caseShot(file)`, moved out of `readCases.test.ts`. It loads a real Inventory
  screenshot from `scripts/case-shots/`, and `picture()` in `testing/images.ts` makes it a file to pick.
- **Traps:**
  - `setValue` fires `change` as well as `input`. To see a field before the user leaves it, set `element.value` and trigger
    `input` alone.
  - Chapter tabs are buttons, so `press(app, 'Level')` opens one.
  - Outpost keeps its three tabs in the page with `v-show`, so the page's text holds all of them. Use `isVisible()` on the
    panels.
  - A test that reads a real shot takes over 5 seconds with coverage on. Read one shot per test, with a longer `timeout`.
  - Vue catches what a watcher throws, so a page test can't show that saving to `localStorage` never throws.
    `outpost.test.ts` does.
- Not tested on purpose: the towers' tracks filling up and the dots on the simulator's tracks differ only in style.
- Two bugs fixed: the Tower Sim with no mold left asked for 0 molds and called them held (and said "in 1 days"), and the level
  chart kept the old history after a save was refused. Seven entries added to `bugs.md`. The first is on every form with a
  date: left open past the reset, it logs on the day before.
- The review broke 73 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
