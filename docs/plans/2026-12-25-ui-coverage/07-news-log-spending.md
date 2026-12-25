# 07: News, Log and Spending

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the News, Log and Spending pages.

## Decisions

- The `fetch` fake serves a small invented `news/index.json` and its notes.
- The year and kind filters and the table of contents on News are deliberate. Test them as they are.

## Files to cover

- `pages/`: `NewsPage`, `LogPage`, `SpendingPage`

## Acceptance

- [ ] News: the list with each filter, a note opened by click and by address, its table of contents, the notes beside it, and
      Back.
- [ ] A note that doesn't exist, one that can't be loaded, and an index that can't be loaded, with trying again.
- [ ] HTML in a note that could run a script is removed.
- [ ] Log: both sheets, the filter by form, more entries near the bottom, nothing saved yet, and a failed read with trying
      again.
- [ ] Spending: each kind of purchase with what it asks for, and a save with the rows that landed. A save that fails.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
