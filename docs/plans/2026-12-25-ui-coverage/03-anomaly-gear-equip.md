# 03: Anomaly, Gear and Equip

Status: done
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

- [x] A normal and a double reward day, filled by hand and saved, with the rows that landed.
- [x] A day already logged shows its runs, and leads on to the next day.
- [x] A screenshot by file pick, drop and paste. A file that isn't an image, one that can't be opened and one the reader
      refuses each say so and fill nothing.
- [x] Gear: adding, removing and restoring an item, the furnace, the limit on items, and a save.
- [x] Equip: items in place, unlogged ones, the unused list and an empty sheet.
- [x] A failed load and a failed save on each page that has them.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 99.25% of lines (395 of 398), each at 85% or more. The `.vue` files went from 68.37% to
  74.34% (1,709 of 2,299).
- **Helpers added:**
  - `images.ts`: `picture(pixels)` makes an image file that opens as those pixels, and `choose(input, file)` picks one in a
    file input. Any other file fails to open. The canvas gives back only the one whole image drawn on it. Nothing fakes
    `new Image()` yet.
  - `browser.ts`: `reduceMotion()` turns reduced motion on, until the test ends. The app then folds and scrolls without its
    beat, so a test needs no long waits.
  - `app.ts`: `saveButton(app)` and `canSave(app)`.
  - `services/anomaly/readScreenshot.fixture.ts`: `frame(day)`, moved out of `readScreenshot.test.ts`.
- **Traps:**
  - Under reduced motion the folds still wait for a `setTimeout` of 0, so use `vi.waitFor` for what comes after one.
  - To test a beat itself, call `reduceMotion(false)`, and fake `setTimeout` only once the page is loaded.
  - A dialog's text is in the page while it is closed. Check `element.open`, not the words.
  - `get` returns no full `DOMWrapper`: type a helper's argument as `Pick<DOMWrapper<Element>, 'get'>`.
- Uncovered on purpose: `GearGrid` clearing its picks when its gear goes, since the page unmounts it first. A picture dragged
  over the dialog, a worn piece that was never logged and an untouched run differ only in style.
- Two bugs fixed: a cleared date on Anomaly ("for Invalid Date", and "Log the next day" threw), and a furnace item that could not
  be finished once sacrifice 2 was opened again before the result was picked. Four entries added to `bugs.md`, all on
  Anomaly. The last one needs the owner's decision.
- The review broke 42 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
