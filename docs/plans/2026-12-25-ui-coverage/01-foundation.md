# 01: Foundation, app shell and shared components

Status: ready-for-agent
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

- [ ] A request the `fetch` fake doesn't know fails its test, also when the page catches the error. Proven once by hand.
- [ ] Signing in, a refused token with its message, and signing out, which clears the read cache.
- [ ] The two navigation bars mark the open page. An old bookmark and an unknown address land where `redirects.ts` says.
- [ ] The theme switch, and that it is remembered.
- [ ] The line about Google's rate limit shows after a stale read and goes away on another page.
- [ ] `ChapterTabs` and `TapGroup` by click and by keyboard, as far as each supports it.
- [ ] `SaveButton` in each of its states.
- [ ] A long list grows near the bottom and starts over when its search changes.
- [ ] `src/testing/` is out of the coverage report and is test code for Sonar.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
