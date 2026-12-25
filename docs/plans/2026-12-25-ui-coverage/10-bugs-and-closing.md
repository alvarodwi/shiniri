# 10: Bugs, final measurement and docs

Status: ready-for-agent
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

- [ ] At least 80% of lines across all `.vue` files. The comments give the final figure and how many entries `bugs.md` held.
- [ ] Every entry in `bugs.md` is fixed, or says why not.
- [ ] The state docs match the fixes, and this plan is archived, with `/sync-state`.
- [ ] `yarn format`, then `yarn check` and `yarn build`, pass.
- [ ] The owner has approved the merge of `test/coverage-ui` to `develop`. Nothing is pushed.

## Comments
