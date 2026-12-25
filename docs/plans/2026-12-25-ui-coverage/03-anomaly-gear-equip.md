# 03: Anomaly, Gear and Equip

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Anomaly page with its screenshot reader, the Gear page and the Equip page.

## Decisions

- Add the browser fakes for images to `src/testing/`: `createImageBitmap` and a canvas that returns prepared pixels.
- One flow reads a real fixture through `AnomalyPage`, with the real reader. `readScreenshot.test.ts` has `frame()`, which turns a
  fixture into pixels: share it instead of copying it.
- Test the other branches of `ScreenshotDialog` directly, with a `reader` of the test's own.
- Keep the existing test in `GearPage.test.ts`.

## Files to cover

- `pages/`: `AnomalyPage`, `GearPage`, `EquipPage`
- `components/`: `PrintViewer`, `ScreenshotDialog`
- `components/anomaly/`: `DayTotal`, `GearGrid`, `ModuleRock`, `ModuleTaps`, `RunCard`
- `components/gear/`: all `.vue` files, and `fold.ts`

## Acceptance

- [ ] A normal and a double reward day, filled by hand and saved, with the rows that landed.
- [ ] A day already logged shows its runs, and leads on to the next day.
- [ ] A screenshot by file pick, drop and paste. A file that isn't an image, one that can't be opened and one the reader
      refuses each say so and fill nothing.
- [ ] Gear: adding, removing and restoring an item, the furnace, the limit on items, and a save.
- [ ] Equip: items in place, unlogged ones, the unused list and an empty sheet.
- [ ] A failed load and a failed save on each page that has them.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
