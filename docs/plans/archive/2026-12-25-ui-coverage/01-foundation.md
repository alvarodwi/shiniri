# 01: Foundation, app shell and shared components

Status: done
Blocked by: none

Spec: `../2026-12-25-ui-coverage.md`

## What to build

The shared test helpers, proven on the app shell, sign-in, navigation, the shared components and a smoke test of every route.

## Decisions

- First check that happy-dom handles what the app needs: `<dialog>` with `showModal` and `close`, focus, hash routing with the
  real router, and `attachTo: document.body`. If it can't, and a small fake doesn't fix it, stop and ask the owner.
- Look at edelweiss's `app.ts`, `browser.ts` and `server.ts` before writing helpers, and take over what fits: opening the app
  at an address, finding controls by accessible name, waiting for words, and the fakes for `matchMedia` and scrolling.
- State that must not leak between tests:
  - `router` is one instance for the whole module.
  - `authStore.ts` holds the sheets API and `readCache`, with its `staleReadAt`. `auth.ts` holds the token.
  - `localStorage` keeps the theme, the open Pulls form, the open Raid tab and the Outpost counts. `sessionStorage` keeps the token.
- A test starts signed in, unless it says otherwise.
- `DataPage.test.ts` and `GearPage.test.ts` have a mount helper of their own. Move both to the shared one.
- The smoke test opens every route on `MOCK_SHEETS` and checks that its page shows and that nothing logs an error. It takes the
  routes from the router, so a new page is included by itself.
- Docs: in `ui/CLAUDE.md`, replace "UI and the Access sign-in are verified by hand" under Checks. A UI change needs a component
  test. The Access sign-in and the look of a page are still checked by hand. Add `src/testing/` under Structure.

## Files to cover

- `App.vue`, `router/index.ts`, `stores/authStore.ts`, `services/google/auth.ts`, `utils/theme.ts`, `utils/nearBottom.ts`,
  `utils/paged.ts`
- `pages/DataPage.vue`
- `components/`: `BackToTop`, `ChapterTabs`, `GlossText`, `SaveButton`, `StickyNote`, `TapGroup`

`MockBanner.vue` exists only in mock mode, so it may stay uncovered.

## Acceptance

- [x] A request the `fetch` fake doesn't know fails its test, also when the page catches the error. Proven once by hand.
- [x] Signing in, a refused token with its message, and signing out, which clears the read cache.
- [x] The two navigation bars mark the open page. An old bookmark and an unknown address land where `redirects.ts` says.
- [x] The theme switch, and that it is remembered.
- [x] The line about Google's rate limit shows after a stale read and goes away on another page.
- [x] `ChapterTabs` and `TapGroup` by click and by keyboard, as far as each supports it.
- [x] `SaveButton` in each of its states.
- [x] A long list grows near the bottom and starts over when its search changes.
- [x] `src/testing/` is out of the coverage report and is test code for Sonar.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 96% of lines together (211 of 219), and each is at 80% or more. The `.vue` files went from 21.64%
  to 61.82% (1,417 of 2,292), largely because the smoke test runs the setup of every page: a high figure for a page does not
  mean its behaviour is tested. Uncovered here: the mock-mode branches, and the two-line split in `ChapterTabs`, which is
  layout.
- happy-dom 21 needs no fakes for `<dialog>`, focus, hash routing, `matchMedia` or scrolling. `matchMedia` reads
  `window.happyDOM.settings.device` (`prefersReducedMotion`, `prefersColorScheme`), with no reduced motion by default.
- **Helpers** in `src/testing/`:
  - `app.ts`: `openApp(path, { signedIn })` mounts the whole app, signed in by default. `button`, `link`, `group`, `nav` and
    `field` find an element by its accessible name, `press` clicks a button, `says` waits for words, `text` reads an element
    on one line, `address()` is the hash path. Importing it also resets the token, both storages and the theme, and
    unmounts everything `mount` made after each test.
  - `server.ts`: the `fetch` fake. `serve(path, json)` and `refuse(path, status)` last for one test, `asked(path)` counts
    requests. By default `/api/token` works and `banners.json`, `bosses.json` and `news/index.json` are empty. It has no
    answer for a note's Markdown yet (07).
  - `sheet.ts`: every test starts with an empty sheet and read cache. `fillSheet(...tabs)` seeds one and returns its api, for
    reading back what a save wrote. `costumes(...)` is the first builder; add others next to it, on `row`.
  - `browser.ts`: `stack(selector, height)` gives a long list a height, `scroll(top, panel?)` scrolls.
- **Traps:**
  - Without `stack`, every element measures as at the top of the screen, so a paged list shows all its items at once.
  - `readCache` keeps the `Date.now` it found when it loaded. To age a cached read, fake `Date` in `vi.hoisted`, as
    `App.test.ts` does.
  - Fake only `Date`, or put real timers back in the test: `vi.waitFor` and the pages wait on the others.
  - `text` puts no space between neighbouring block elements.
  - An unexpected request was proven by hand to fail its test, also when the page catches the error.
- The smoke test, `router/routes.test.ts`, also fails on any `role="alert"`. Outpost has one, listed in `ALERTS`, because
  `MOCK_SHEETS` has level costs only up to 806. A route with a parameter needs its values in `PARAMS`.
- Two bugs fixed: Spending had no `<main>`, and no link in the Section bar was marked for a screen reader on a Report
  section. Two more are in `bugs.md`.
