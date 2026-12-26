# 07: News, Log and Spending

Status: done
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

- [x] News: the list with each filter, a note opened by click and by address, its table of contents, the notes beside it, and
      Back.
- [x] A note that doesn't exist, one that can't be loaded, and an index that can't be loaded, with trying again.
- [x] HTML in a note that could run a script is removed.
- [x] Log: both sheets, the filter by form, more entries near the bottom, nothing saved yet, and a failed read with trying
      again.
- [x] Spending: each kind of purchase with what it asks for, and a save with the rows that landed. A save that fails.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-26: Done. The listed files are at 100% of lines. The `.vue` files went from 89.89% to 91.88% (2,115 of 2,302).
- **Helpers added:**
  - `server.ts`: `serveText(path, text)` answers with plain text, such as a note's Markdown. `hold(path)` keeps an address waiting
    until the function it returns is called, or the test ends.
  - `browser.ts`: happy-dom's `nodeName` and `createNodeIterator`, corrected for DOMPurify. Without them it stopped at the first element
    and let scripts through. Chrome does not have the problem.
- **Traps:**
  - The fake sheet answers so fast that "Reading…" can be gone before `vi.waitFor` looks. `slow(api)` in `LogPage.test.ts` waits
    20 ms before each read.
  - An `<iframe>` in a test prints a long error from happy-dom, also when it is removed.
  - Vitest hides `console.log` of a test that passes.
- Not tested on purpose: the receipt sticking on again for each save is drawing only.
- Four bugs fixed: News read a note twice when opened by its address, stayed busy after a note was closed while it loaded, and could
  show the error of an earlier read over a note that loaded. The Log kept saying "Looking for Gear…" when a filter left the screen
  empty.
- Their tests are in the commits after them, but the one for the earlier read is with its fix. Two entries added to `bugs.md` and two
  extended. One writes wrong data: Spending, left open past midnight, saves on the day before, now in the first entry.
- The review broke over 70 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
