# Hardening: Equip Unplaced, route redirect, Exchange rename

Branch: `fix/hardening` (from `develop`). UI only; no sheet contract change, no manual sheet step.
Three independent commits so each can be reverted alone.

## 1. Equip shows rows it cannot classify

Today `ui/src/pages/Equip.vue` draws only rows whose manufacturer, class and slot are in
`MANUFACTURERS`, `CLASS_TYPES`, `SLOTS` (`types/gear.ts`). Any other `EquipCompare` row is read and
dropped silently (`docs/state/ui-journal.md`, Known gaps).

- Add an `unplaced` computed: `store.rows.filter((r) => !known(r))` (`known` already exists).
- Render an "Unplaced" section under the grid with the raw manufacturer / class / slot text and the
  haul / equipped numbers, plus the count in the heading. Hidden when empty.
- Do not guess a mapping. The owner fixes the sheet; the section is only the warning.
- Test: store with one unknown-slot row shows it in Unplaced and not in the grid; all-known shows no
  section. (The page has no component tests today; test the pure split in a small helper if a
  component test needs test-utils the repo lacks.)
- Update `ui-journal.md`: remove the Known gap.

## 2. Unknown hash path redirects

Today an unknown hash path renders a blank page (`ui-navigation.md`, Known gaps).

- In the router, add a catch-all `{ path: '/:pathMatch(.*)*', redirect: <default landing route> }`.
  Find the landing route in `ui/src/router` first; do not hardcode a guess.
- Test: `router.resolve('/nope')` lands on the default route.
- Update `ui-navigation.md`: remove the Known gap.

## 3. SpareBody -> Exchange (code names only)

The sheet tab is already `Exchange` (`EXCHANGE_TAB` exists). Rename the remaining identifiers.
Sheet strings are not touched.

- Files: `ui/src/pages/SpareBody.vue`, `services/spareBody/*`, `stores/spareBodyStore*`,
  `types/spareBody.ts` and their tests -> `Exchange*` / `exchange/`. Use `git mv` so history follows.
- Identifiers: `useSpareBodyStore`, `SpareBodyEntry`, `spareBodyPool`, the store id `'spareBody'`,
  route name and path if they use it, `SPARE_SOURCES`. Check the router, `Pulls.vue`,
  `services/other/otherRows.ts`, `config/sheets.ts` and `mockFlow.test.ts` (all reference it).
- Do not rename anything that is a sheet header or tab string. If a user-facing label says "Spare
  body", ask before changing the text; it may be the game's own term.
- If the route path changes, keep the old path as a redirect so bookmarks work.
- Stale comments: fix "Molds" in `services/molds/moldRows.ts` and "SpareBody" in the renamed
  rows file (`sheet-writer.md` Known gaps), and drop that Known gap.
- Docs: grep `docs/state/`, `docs/sheet-formulas.md` for `SpareBody` and update the prose that names
  code (leave archived plans alone).
- Verify: `vue-tsc`, unit tests, prettier from `ui/`.

## Done when

`grep -ri spareBody ui/src docs --exclude-dir=archive` returns only sheet-verbatim strings (if any),
type check and tests pass.
