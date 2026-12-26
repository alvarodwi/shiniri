# 09: Recap and Gacha Heatmap

Status: done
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

- [x] Both recaps for each period, a section with nothing in it, and too few snapshots.
- [x] The Nikkes obtained, with copies and new ones, and the costumes, with art that is missing or fails to load.
- [x] The heatmap: each view, another year, a day chosen by click and by keyboard, and its details.
- [x] The weekdays, with enough data to compare and with too little.
- [x] Nothing logged, a failed load and trying again, on each page.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-26: Done. The listed files are at 100% of lines. The `.vue` files went from 96.75% to 99.65% (2,302 of 2,310).
- `RecapPage.test.ts` covers the page with both tabs, `RecapLine` and `useCountUp`. No helper was added to `testing/`.
- **Traps:**
  - Two sheets in one test share the read cache, so the second page shows the first one's figures. Use one test for each.
  - To test the count, load the page first, then fake `performance` and `requestAnimationFrame`.
  - happy-dom doesn't turn Enter or Space on a button into a click. The heatmap's test shows that the arrows move the focus, that a click
    picks a day, and that the page leaves both keys to the browser. Picking by key was not tried in a real browser.
  - The pre-commit hook tests the working tree, not what is staged. A test that isn't committed yet can stop the commit of another fix.
- Not tested on purpose: the colours of the days, the bars and the paper of a day's note are drawing only. The day's label has the same figures.
- Five bugs fixed:
  - The Recap headline could end on the figure of the period before when switched quickly, and could start below zero.
  - A screen reader got "4floors" as one word.
  - A Nikke obtained showed a broken image when the portrait is missing.
  - Recap and Heatmap said "1 floors", "1 pulls" and "1 molds", and the Gacha Recap "1 HQ Molds opened" and "1 Copies from".
- Their tests are in the commits after them. No entry was added to `bugs.md`, but the one on the Report's old figures now names the Recap and the
  Heatmap too. None writes wrong data.
- The review broke 103 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
