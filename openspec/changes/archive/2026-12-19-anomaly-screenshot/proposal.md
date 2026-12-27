# Anomaly module counts from a Total Reward screenshot

Status: ready-for-human

Branch `feat/anomaly-screenshot`. UI only: no sheet contract change, no CLI change, no manual sheet
step. Decision record: `docs/decisions/0026-anomaly-screenshot-read-in-the-browser.md`.

## What

On the Anomaly page, "Read a screenshot" opens a dialog that takes the game's Total Reward screen
by drag and drop, paste (while open) or file pick. A good read fills every run's module count and
sets double day, then closes. Boss, stage, dropped, gear and note stay as they are, and nothing
saves by itself. A bad read keeps the dialog open with its reason and fills nothing. The button is
hidden once the day is logged.

## Rules

- The screenshot is scaled to 1080 tall and read from the horizontal centre, so phone and PC shots
  work alike.
- Each round's BONUS slots run credit box, module, then on a double reward day a second box and
  module (Reward+). A missing module means 0.
- Round k fills run k; on a double reward day it fills run 2k-1 (its usual module) and run 2k
  (Reward+).
- Two boxes on some rounds but not all, no box, or a count without a clear match: not filled.
- No checksum against the total row (dropped during the build: its digits run to 15 and the
  samples hold too few of them).

## Done

- `ui/src/services/anomaly/readScreenshot.ts` (reader, `toModuleCounts`), `readTemplates.ts`
  (generated), fixtures from the 3 samples, tests.
- `anomalyStore.applyScreenshot`, `components/anomaly/ScreenshotDialog.vue` (on `PrintViewer`),
  the button in `pages/Anomaly.vue`.
- `ui/scripts/cut-anomaly-templates.ts` regenerates templates and fixtures from the PNGs.

## Owner check before merge

- Read a real phone screenshot of the Total Reward screen. Only 1080p PC samples were available;
  1440 and 2160 tall were checked by upscaling those, and below 1080 tall counts fail safe.
- Paste from the clipboard on PC (the drop and file paths were driven in headless Chrome; paste
  was not).
- A non-Kraken day, to confirm the BONUS layout is the same.
