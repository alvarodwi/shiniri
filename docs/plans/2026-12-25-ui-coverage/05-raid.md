# 05: Raid

Status: ready-for-agent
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

- [ ] Solo: a season saved, with the row that landed. A logged season is shown and can't be saved again. A save that fails.
- [ ] Union: by member and by boss, both modes, an opened row with its hits and final hit, and a season without the reader's
      own hits.
- [ ] Rush: the year's best and total, a rank that can't be read, and a season that opens in Solo.
- [ ] Switching tabs with a changed Solo form, both answers to the question. The last tab is remembered.
- [ ] An old bookmark opens Solo once and leaves the address clean.
- [ ] An empty sheet, a failed load and trying again, on each tab.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
