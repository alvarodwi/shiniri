# UI Recap

## Purpose

`/stats/recap`, Journal tab (`pages/RecapJournal.vue`; `pages/Recap.vue` wraps it and the Gacha tab with a ChapterTabs switch): a read-only page showing what the account gained over the last 7 and 30
days, from the daily `Profile` snapshots the CLI writes. Nothing is written. Paths are under `ui/src/`.

## Public surface
- Page: `pages/RecapJournal.vue`, first in the Stats nav group, under the `pages/Recap.vue` wrapper (route in `router/index.ts`). A Week | Month
- Page: `pages/Recap.vue`. Last in the Journal nav group, route in `router/index.ts`. A Week | Month
  `TapGroup` picks which column the one yellow `StickyNote` shows; Week first.
- Logic: `services/recap/recap.ts#recap` takes the loader's columns for `RECAP_READS` and returns
  `{ asOf, columns: [Week, Month] }`, or `null` when fewer than two snapshots exist (page says "Needs two
  daily snapshots"). Each column is `{ title, span, sections: [{ title, rows: [{ label, value, change }] }] }`.
  Tests: `services/recap/recap.test.ts`.
- Shared helpers (`snapshots`, `period`, `datedRows`) live in `services/recap/period.ts`; `ui-gacha-recap.md` uses them too.
- Store: `stores/recapStore.ts` reads the three tabs through the Facts loader and shares the stats read
  cache (`useStatsStore`). Loading, error (with Retry) and ready states.

## Invariants and rules

- Both columns anchor on the latest `Profile` snapshot, never on today. The baseline is the nearest
  snapshot on or before latest minus 7 or 30 days; with none, the first snapshot and the span reads
  "since <date>". A gap makes the span longer, and the span shows the real dates.
- Modules (`Anomaly`) and gear (`Gear`, by source) count rows dated after the baseline day up to and
  including the latest day, so a column covers one stretch. Anomaly gear is counted only via `Gear`.
  Dates go through the Facts game-day conversion.
- A row is hidden when its change is 0, or when a baseline or latest cell is blank (never read as 0).
  A section with no rows says "No change". Campaigns show a stage range; towers show floors gained;
  resources show the balance and the net change.
- Raids, `LevelLog` and `Special` are not read.

## Look

- The headline is the column's row count in Zen Old Mincho at 6rem, counting up over 700ms when a note is
  pressed on (`watch(total)`); it shows at once under `prefers-reduced-motion`. Quiet columns say
  "A quiet week." in the Klee One remark.
- Each row leads with its change at 2.25rem (1.25rem when the change is longer than 7 characters), then the
  label and "now X". The row is the shared `RecapLine` (also the Gacha recap). Game art (`ROW_ART` by row label; `Art`, `white`, `color` in `components/gear/art.ts`) is a 3.5rem sticker overhanging the note edge by 22px:
  white glyphs through `Glyph`, colour art with a white keyline. Tower rows keep the inked corp glyph; the nine `Recycle X` rows use the coloured console (`recycleArt`, Personal is the plain `recycle_console`). Section titles have no icon. DESIGN.md, The Ledger Rule.

## Gotchas

- `Profile` history starts 2026-11-19, so Month reads "since 19 Nov" until about 19 Dec 2026.
- The overhanging stickers are not checked on a 390px screen or in night mode.

## Known gaps

- No calendar periods or other ranges. The Gacha side is `ui-gacha-recap.md`.
