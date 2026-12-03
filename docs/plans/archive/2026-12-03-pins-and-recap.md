# Pinned facts and the 2026 recap

Branch: `feat/pins-and-recap` (from `develop`). UI only; read-only on the sheet, no contract change.
Two parts that ship together or apart. The recap is time-bound: aim to release before 2026-12-31.

## Part A: pinned facts strip

Goal: pick 4-6 facts once and see them at the top of Facts (or the landing page) without searching.

- State: array of fact ids in `localStorage` under one key, with a small `usePins` composable or a
  Pinia store following the existing stores (`statsStore.ts`). Ids that no longer exist in `FACTS`
  are dropped on read.
- Pick: a pin toggle on the fact card (`ui-stats-card.md` owns the card). A pinned fact keeps its
  current filter values, so store `{ id, filters }`, not just the id.
- Strip: reuse the existing card component and the loader/cache from `ui-stats.md`; do not compute
  anything new. Load only the tabs the pinned facts read.
- Cap at 6; show a disabled state with a message at the cap.
- Non-goals: syncing pins across devices (no server copy, root `CLAUDE.md`), reordering.
- Tests: pin / unpin / stale id / cap; filters round-trip.
- Docs: `ui-stats-card.md` (pin toggle), `ui-stats.md` (pins state, localStorage key).

## Part B: yearly recap ("2026 in numbers")

Goal: one page or card set summarizing a calendar year from facts that already exist.

- First check `ui/src/pages/Stats.vue` and `reportStore.ts` (`currentYear`, `setPeriod`): the
  Stats report is already period-based (`ui-report.md`). The recap may be a preset of that page
  rather than a new page. Read `ui-report.md` and decide before writing code; the likely smallest
  change is a "Year in review" period preset plus a curated list of fact ids.
- Content (curated, in one list): pulls and SSR count, gems spent, best / worst luck vs odds,
  most-pulled banner, mold shards, longest streaks (`rules.ts` `runs`, `longestGap`), clears,
  union raid best hits. Pick only facts that already return a value for a year range
  (`ranges.ts`, `dateRange`).
- Render for screenshots: a compact view that fits a phone width. A "copy as image" button is out of
  scope; screenshots are enough.
- Tests: the curated list only references existing fact ids; a year range returns a value for each
  or an explicit empty state.
- Docs: `ui-report.md` or `ui-stats.md` for the preset.

## Order

A first (small, reused by B's curated list as "pin all of these"), then B.

## Done when

Pins survive a reload and a new device shows none; the recap for 2026 renders from sheet data in
mock mode and on the real sheet.

## Outcome

Part A shipped on `feat/pins-and-recap`. Part B (recap) dropped: `/stats` with a year period already covers it.
