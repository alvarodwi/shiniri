# Tasks

## 1. Shared flip card

- [x] 1.1 Move the flip card, art placement, fallbacks and styles from `CostumesPage.vue` into `components/FlipCard.vue`, with the height reserve as a CSS custom property. Verify `CostumesPage.test.ts` passes unedited.
- [x] 1.2 Compare the Costumes viewer before and after at 390x844 in the day and night themes, both faces. Verify there is no visible difference.
- [x] 1.3 Update the `ui-costumes-banners` Notes to name the shared card and where its code lives. Verify every path and symbol named there exists.

## 2. Database viewer

- [x] 2.1 Use `FlipCard` in `DatabasePage.vue`: mat in the element colour, vertical name, icons and "Details ↻" on the front; the details note and an Art tape on the back; attributes in the front's label. Verify with a test that turns the card and back.
- [x] 2.2 Return to the front on open, on step and on picking a skin. Verify with a test for each.
- [x] 2.3 Fall back from full art to thumbnail to name. Verify by updating the missing-art test.
- [x] 2.4 Delete `measure`, `fit`, `BASELINE` and the styles they leave unused. Replace the baseline test with one that checks the art is scaled to the figure, and verify `DatabasePage.test.ts` passes.
- [x] 2.5 Rewrite the `ui-database` Notes (viewer detail, the `measure` gotcha) and extend the flip card rule in `DESIGN.md` to the Database. Verify every path and symbol named exists.

## 3. Integration

- [x] 3.1 Check the Database viewer at 375x667, 390x844 and desktop in both themes, with a Nikke that has many skins, one with none, a wide pose and a long name. Verify there is no scrollbar, no covered label, and the tapes stay put while stepping.
- [x] 3.2 Run `yarn format`, then `yarn check` from `ui/`. Verify both pass.
