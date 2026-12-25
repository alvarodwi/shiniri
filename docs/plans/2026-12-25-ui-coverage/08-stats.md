# 08: Stats report and Facts

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Stats report, its group pages and the Facts page with its sheets and filters.

## Decisions

- The facts and the report's engine have their own tests. Test what the pages do with an answer, not the answer's numbers.
- Facts are drawn with `Math.random`. Fix it in the test, or choose the fact by hand.
- Test `DateRangeInput` and `SearchList` directly for their other branches.
- Set the date where a period depends on it.

## Files to cover

- `pages/`: `StatsPage`, `StatsGroupPage`, `FactsPage`
- `components/report/`: both
- `components/stats/`: all `.vue` files
- `stores/reportStore.ts`, `stores/pickerStore.ts`: what the pages leave uncovered

## Acceptance

- [ ] The report's overview, each kind of group, another period and an unknown group in the address.
- [ ] Facts: a random one, one chosen from the list, and each kind of filter, all filters at random included.
- [ ] A fact's card when it is loading, ready, empty, waiting for a filter and failed, with trying again.
- [ ] The breakdown, opened and closed, with a tie.
- [ ] The sheets: search, picking and closing, with focus back on the filter's chip.
- [ ] A range of dates, by preset and by hand, and one that can't be used.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
