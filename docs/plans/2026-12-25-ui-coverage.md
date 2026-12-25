# UI component tests

Status: ready-for-agent

Component tests for `ui/`, to reach 80% of the lines in its `.vue` files. On 2026-12-25 they were at 21.64% (496 of
2,292). `ui/` overall was at 73.48% (5,678 of 7,727), because services and stores are tested well already.

The model is edelweiss's frontend coverage, in the sibling checkout `../edelweiss`: `.scratch/frontend-coverage/` for its
spec, tickets and notes, and `frontend/src/testing/` for its helpers. This spec wins where the two differ.

Tickets are in `2026-12-25-ui-coverage/`, each done in a fresh session. No sheet contract change and no manual sheet step.

## Decisions

### Target

- 80% of lines across all `.vue` files, with no padding tests. Trivial files are covered through their parents.
- Each ticket reaches 80% of lines across the files it lists. A single file may fall below that if the ticket's comments
  say why.
- No threshold in `yarn check`. Coverage is measured at the end of each ticket.

### Scope

- `ui/` only: every `.vue` file, and the `.ts` files that only the UI exercises, as each ticket lists them.
- Out of scope: the CLI, services and stores that have their own tests, screenshot comparisons and tests in a real browser.

### Tests

- Mount pages with their real children for the main flows. Test a component directly only when it has many branches of its
  own.
- Use the real app, router and stores, with a fresh Pinia for each test.
- Assert on what the user sees and does: text, roles, labels, the resulting address and the rows that landed in the sheet.
  No snapshots, no checks on CSS classes or component internals.
- Don't test a service's calculation again. Test what the page does with it.
- Tests sit beside their source as `*.test.ts`.

### The sheet

- The fake is at `useSheetsApi()`, with `createMockSheetsApi` from `services/mock/mockSheetsApi.ts`. The real stores, read
  cache and `writeTabsAtEnd` run on it. `sheetsApi.test.ts` already covers the HTTP layer. No MSW.
- A save's test checks the tab's rows and its `AuditLog` row.
- Each test seeds only the rows it needs, through typed builders that take their headers from the `TabSpec`s. Data is
  invented, never copied from the real sheet or its copy.
- `MOCK_SHEETS` also feeds `yarn dev:mock`, so only the smoke test of every route uses it.
- A small `fetch` fake serves `banners.json`, `bosses.json`, `news/` and `/api/token`. Any other request fails its test, even
  when the page catches the error.

### Tools

- `@vue/test-utils` is the only new dependency. The environment stays happy-dom.
- `src/testing/` holds what tests share. The app never imports it. It is left out of coverage in `vite.config.ts` and counted
  as test code in `sonar-project.properties`.
- Add a builder or fake when a test first needs it, not ahead of time.

### Canvas, images and charts

- Fake only what the browser does: `createImageBitmap`, image loading and the canvas. The real code runs on the pixels they
  return.
- The Anomaly screenshot flow uses a real fixture from `services/anomaly/fixtures/`. `iconFit.ts` and `artBounds.ts` get tiny
  made-up images.
- Test charts by their labels, values and interactions, not by the shapes they draw.
- Real layout, scrolling and drawing stay untested.

### Bugs

- A small, obvious bug gets its own `fix:` commit, with the test that caught it.
- Anything larger or debatable goes in `2026-12-25-ui-coverage/bugs.md`: what happens, what should, the steps, and the file and
  line. A bug that writes wrong data to the sheet goes at the top. Never write a test that locks in the wrong behaviour.
- Ticket 10 fixes what is in `bugs.md`. No fix ships earlier as a hotfix.

### Delivery

- All tickets go on one branch, `test/coverage-ui`, cut from `develop`. This is one branch per spec, as in `CLAUDE.md`.
- 02 to 09 need only 01 and can go in any order, one at a time, since they share the branch. 10 is last.
- Each session commits its tests, reviews them for behaviour they miss or would not notice breaking, and commits what the
  review adds. It doesn't wait for the owner's approval.
- Before ending, each session ticks its acceptance list and writes what the next ones need under its ticket's `## Comments`:
  helpers added, traps found and the coverage reached. Start a session by reading the comments of the finished tickets.
- The owner approves one merge to `develop`, after ticket 10. Nothing is pushed.

## Measuring

In `ui/`, while working on a ticket:

```sh
yarn vitest run --coverage --coverage.reporter=text src/pages src/components src/router src/stores src/utils
```

It skips the tests in `services/`, so ignore that folder's figures. For the figure across `.vue` files, run
`yarn test --coverage` (15 s on 2026-12-25), then:

```sh
awk -F: '/^SF:/{v=/\.vue$/} /^LF:/&&v{t+=$2} /^LH:/&&v{h+=$2} END{printf "%.2f%% (%d of %d)\n",100*h/t,h,t}' coverage/lcov.info
```
