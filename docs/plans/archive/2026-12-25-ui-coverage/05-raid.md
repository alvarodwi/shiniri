# 05: Raid

Status: done
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Raid page with its Solo, Union and Rush tabs.

## Decisions

- Leaving a changed Solo form asks through `window.confirm`. Spy on it.
- Test `RushChart` directly for its other branches, by labels and values.

## Files to cover

- `pages/`: `RaidPage`, `SoloRaidPage`, `UnionRaidPage`, `RaidRushPage`
- `components/`: `RaidBoss`, `SeasonStepper`, `soloRaid/RushChart`, `union/SquadIcons`
- `stores/`: `bossesStore.ts`, `unionRaidStore.ts`

## Acceptance

- [x] Solo: a season saved, with the row that landed. A logged season is shown and can't be saved again. A save that fails.
- [x] Union: by member and by boss, both modes, an opened row with its hits and final hit, and a season without the reader's
      own hits.
- [x] Rush: the year's best and total, a rank that can't be read, and a season that opens in Solo.
- [x] Switching tabs with a changed Solo form, both answers to the question. The last tab is remembered.
- [x] An old bookmark opens Solo once and leaves the address clean.
- [x] An empty sheet, a failed load and trying again, on each tab.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 100% of lines (271 of 271). The `.vue` files went from 78.95% to 84.39% (1,936 of 2,294).
- **Helpers added:** in `testing/sheet.ts`, `failing(api, tab)` is the sheet with every read of one tab refused, and `away` refuses any one
  call. Both moved out of `OutpostPage.test.ts`.
- **Traps:**
  - happy-dom has no `window.confirm`, so there is nothing to spy on. Use `vi.stubGlobal('confirm', vi.fn())`, and
    `vi.unstubAllGlobals()` afterwards.
  - Union reads through the read cache. To show that a page doesn't read again, clear `readCache` before making the sheet fail.
  - A boss with no image for its property gets its first one. Give it two, with the right one second, to test which is picked.
- Not tested on purpose: tally marks, day colours and the line of the rank chart are drawing only.
- Three bugs fixed: Solo showed a failed read twice, with a "Try again: Save season" that could not be pressed, the season stepper had
  a name but no role, and Union said "1 bosses down" and "1 hits". Their tests are in the commit after them. Five entries added to
  `bugs.md`. None writes wrong data.
- `docs/state/ui-navigation.md` said that Union's hard total uses `damageDealt`. It is the sum of the hits, so the doc is corrected.
- The review broke over 70 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
