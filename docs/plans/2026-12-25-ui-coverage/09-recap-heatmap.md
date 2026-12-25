# 09: Recap and Gacha Heatmap

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Recap page with its Journal and Gacha tabs, and the Gacha Heatmap page.

## Decisions

- `recap.test.ts`, `gachaRecap.test.ts` and `heatmap.test.ts` cover the calculations. Test what the pages do with them.
- `useCountUp` skips its count when the reader prefers reduced motion. Use that, except in one test of the count itself.
- Set the date, and put it back afterwards.

## Files to cover

- `pages/`: `RecapPage`, `RecapJournalPage`, `RecapGachaPage`, `GachaHeatmapPage`
- `components/RecapLine.vue`
- `stores/recapStore.ts`, `stores/gachaRecapStore.ts`, `utils/useCountUp.ts`

## Acceptance

- [ ] Both recaps for each period, a section with nothing in it, and too few snapshots.
- [ ] The Nikkes obtained, with copies and new ones, and the costumes, with art that is missing or fails to load.
- [ ] The heatmap: each view, another year, a day chosen by click and by keyboard, and its details.
- [ ] The weekdays, with enough data to compare and with too little.
- [ ] Nothing logged, a failed load and trying again, on each page.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
