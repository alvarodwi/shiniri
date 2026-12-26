# 08: Stats report and Facts

Status: done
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

- [x] The report's overview, each kind of group, another period and an unknown group in the address.
- [x] Facts: a random one, one chosen from the list, and each kind of filter, all filters at random included.
- [x] A fact's card when it is loading, ready, empty, waiting for a filter and failed, with trying again.
- [x] The breakdown, opened and closed, with a tie.
- [x] The sheets: search, picking and closing, with focus back on the filter's chip.
- [x] A range of dates, by preset and by hand, and one that can't be used.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-26: Done. The listed files are at 100% of lines. The `.vue` files went from 91.88% to 96.75% (2,233 of 2,308).
- **Helper added:** `holding(api, tab)` in `testing/sheet.ts` keeps the reads of one tab, or of any, waiting until the function it returns
  is called. `ModesPage.test.ts` had its own, now gone.
- **Choosing a random fact:** `draws(...)` and `at(id)` in `FactsPage.test.ts` fix `Math.random` for the next draws: first the fact, then
  its filters. The filters are drawn only once the tab is read, so wait for the card before the next `draws`, or a leftover one counts.
- **Traps:**
  - A `<label>` around a `<select>` has the options in its name, so `field` can't find it. Get the select itself.
  - Check the focus by element, not by its words: when the focus is lost it is on `body`, which holds every word of the page.
  - The stats store keeps the columns it read for the session, so a test that changes the sheet needs a new `openApp`.
- Not tested on purpose: the length of the report's bars is drawing only.
- Three bugs fixed, all on Facts: a fact read late replaced a newer one, Escape did nothing in the pick sheet once a category was
  picked, and a fact's filter could open on top of a pick sheet that was opened again. The tests of the first two are in the
  commit after them. Two entries added to `bugs.md`. None writes wrong data. The first, the Report keeping old figures after a save, needs the
  owner's decision.
- Escape was fixed against happy-dom only, not tried in a real browser.
- `reset` in `reportStore.ts` had no callers, so it is removed.
- The review broke 114 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`. What still goes
  unnoticed changes nothing the user sees, such as `foldKey` in `FactsPage.vue`: the card's loading state already folds the rows.
