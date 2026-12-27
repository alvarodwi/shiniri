# 10: Bugs, final measurement and docs

Status: done
Blocked by: 02, 03, 04, 05, 06, 07, 08, 09

Spec: `../2026-12-25-ui-coverage.md`

## What to build

The fixes for `bugs.md`, the check that the `.vue` files reached 80%, and the docs.

## Decisions

- Measure first. If the `.vue` files are below 80% of lines, close the gap in the files with the most uncovered lines that
  matter.
- Put every debatable entry in `bugs.md` to the owner, with a recommendation, before fixing any of them. Go straight ahead with
  the ones that have one clear answer.
- Each bug gets its own `fix:` commit with a test that failed before it. End its entry with what was decided.
- If a fix changes what is written to the sheet, stop and ask: the CLI may need the same change (`CLAUDE.md`, Contract
  changes and releases).

## Acceptance

- [x] At least 80% of lines across all `.vue` files. The comments give the final figure and how many entries `bugs.md` held.
- [x] Every entry in `bugs.md` is fixed, or says why not.
- [x] The state docs match the fixes, and this plan is archived, with `/sync-state`.
- [x] `yarn format`, then `yarn check` and `yarn build`, pass.
- [x] The owner has approved the merge of `test/coverage-ui` to `develop`. Nothing is pushed.

## Comments

- 2026-12-26: The `.vue` files were at 99.65% of lines (2,302 of 2,310) before the fixes and are at 99.58% (2,362 of 2,372) after them, so
  there was no gap to close. All 2,471 tests pass.
- `bugs.md` held 30 entries. All 30 are fixed, and each one says how. The owner settled the debatable ones first (its Decisions).
- One commit per cause instead of one per entry, as the owner agreed. The new tests were run against the old code, where they fail.
- No fix changes how the sheet is written, only which date a form left open past the reset logs on, as agreed. The CLI needs no change.
- Escape on the Nikke sheet and the swipe on the costume strip were both reproduced in Chrome, and are gone there with the fixes.
- **Not checked:** a real phone, and the real sheet.
- The owner approved the merge to `develop` on 2026-12-26.
