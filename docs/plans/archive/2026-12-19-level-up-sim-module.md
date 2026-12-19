# Level-up simulation rules move out of LevelUpSim.vue

Status: ready-for-agent

Branch: `feat/level-up-sim-module`, cut from `develop`. UI only. No sheet contract change, no manual
sheet step.

Source: `docs/plans/2026-12-16-architecture-review/02-level-plan-out-of-levelupsim.md`, grilled
2026-12-19. Vocabulary: **Level-up simulation**, **Reach**, **Behind schedule**, **Level-up pace** in
`GLOSSARY.md`. ADR 0024 (projections count from the last logged milestone) still holds.

## Problem

`ui/src/components/outpost/LevelUpSim.vue` combines the pure, tested functions of
`services/outpost/outpost.ts` and `services/outpost/pace.ts` in about 220 lines of untested script:
the goal rows and verdicts (`toGoal`, `verdict`, `covered`, `reach`, `boxWord`), the goal-date guard
chain (`when`), the `lag` verdict ladder, the `byDate` / `isDay` horizon clamp, and the `n` /
`plural` helpers. Bugs hide in how the page calls the pure functions.

## Decisions

1. Behaviour-preserving move. Every sentence, branch and number stays as it is today. Tests pin the
   current output, including this case: anchor (last LevelLog milestone) 820, typed synchro 815,
   goal 818 gives no goal date (`goal <= anchor.level`) while the Goal note says it is short. Any
   behaviour change is a separate ticket.
2. New module `ui/src/services/outpost/levelUpSim.ts`, tests in `levelUpSim.test.ts`. `pace.ts`
   stays as the low-level pace maths, unchanged.
3. Two pure functions, one per note, since the notes share only `synchro`, `goal` and the reach:
   - `simGoal({ costs, rates, counts, hand, mode, synchro, goal })` returns:
     - `state`: `'noGoal' | 'reached' | 'unpriced' | 'ready'` (today's template chain: goal null;
       `goal <= synchro`; no `need`; otherwise ready). Only called with a non-null synchro, as the
       note only shows then.
     - `rows`: per resource in `RESOURCES` order, `{ r, need, hand, boxes, funds, have, gap,
       boxes1h, boxText }`, and `short`, the rows with a negative gap. `boxes` and `funds` are what the counts are worth (0 without rates);
       `boxes1h` is `oneHourBoxes(-gap, …)` or null without rates; `boxText` is today's
       "≈ N [more ]1H box(es)" sentence, or null.
     - `verdict`, `covered`: today's sentences.
     - `reach`: `{ levels, where, why }` or null, as today. `levels` feeds `simPace`.
   - `simPace({ history, today, synchro, goal, byDate, reachLevels })` returns `null` when
     `levelPace` gives no pace, otherwise `{ paceLine, when, goalLine, lag, lagLine, maxDate, byLevel }`, with `when`
     (`null | 'far' | { day, year, days }`) and `lag` (`{ expected, levels, backed, behind,
     verdict }` or null) shaped as today.
   - Inputs are plain values; `today` is passed in. The module never reads the clock or storage.
4. The module builds the English, as the stats facts do: the wording is part of the rule (one level
   short reads "Due a level-up.", not behind). `n`, `plural` and `boxWord` move into it, and so do
   the Pace note's goal line ("too far out to guess", "overdue by N days", "in ~N days") and the
   "About N by now; your stock covers M." line, returned as sentences.
5. Also exported: `nextMilestone(level)` (default goal) and `isDay(value, today)` (stored `byDate`
   check and the `byLevel` clamp).
6. `LevelUpSim.vue` keeps `GOAL_KEY`, `DATE_KEY`, `readLocal` / `saveLocal`, the input refs, the
   reactive `today` and its visibility watch, and the level store's loading and error states. Its
   template switches on `state` / `null` and renders the returned rows and sentences.
7. `prettyDate` moves from `ui/src/stores/levelStore.ts` to `ui/src/utils/prettyDate.ts`. Update
   its importers: `levelStore.ts`, `components/level/LevelForm.vue`, `LevelUpSim.vue`, and the new
   module. No re-export from the store.

## Out of scope

- `ui/src/pages/Outpost.vue`: checked, it is IO wiring, tab state and clear/undo, with no rule
  chain worth moving.
- Any behaviour change, including the 815/818 case above.
- A component test for `LevelUpSim.vue`.

## Tests

`levelUpSim.test.ts`, unit tests only:

- `simGoal`: each `state`; verdict with 0, 1, 2 and 3 resources short; `covered` when all are
  covered (with the spare amounts) and when some are; reach stopped by the level table and by a
  resource; `boxText` with and without "more", 1 box vs many, and null without rates.
- `simPace`: null without a pace; every rung of `when`'s guard chain (no anchor, no synchro, no goal,
  `goal <= synchro`, `goal <= anchor.level`, including 815/818); `'far'` past the cap; an overdue
  date (negative `days`); a next-year date keeps its year, this year's drops it; all four `lag`
  rungs (`> 1` behind, 1 due, 0 on pace, negative ahead) and `backed`; `byLevel` for a day in range,
  past `maxDate`, and before `today`.
- `nextMilestone` and `isDay` edge cases (null, exact multiple of 5, malformed or past date).
- Existing `pace.test.ts` and `outpost.test.ts` stay green unchanged.

## Docs

- `docs/state/ui-outpost.md` via `/sync-state` when done.
- Archive this spec and ticket 02, and update the architecture review's `map.md`, as with ticket 01.

## Done when

`LevelUpSim.vue`'s script holds only inputs, storage, `today`, the store, and calls to `simGoal` /
`simPace`; the page reads the same as before; and `yarn test`, `yarn typecheck` and `yarn lint` pass
in `ui/`.
