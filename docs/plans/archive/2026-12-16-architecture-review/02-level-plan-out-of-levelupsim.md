# Untested projection logic in LevelUpSim.vue

Status: wontfix

Superseded by `docs/plans/2026-12-19-level-up-sim-module.md`.

## Files

- `ui/src/components/outpost/LevelUpSim.vue` (465 lines, about 220 of script).
- `ui/src/services/outpost/pace.ts` (`levelPace`, `goalDate`, `levelBy`, `paceHorizon`, `behind`):
  pure and tested (`pace.test.ts`). ADR 0024: pace counts from the last LevelLog milestone.

## Friction

The pure parts were extracted, but the logic that combines them stays in the component, untested:

- the goal derivations (`toGoal`, `verdict`, `covered`, `reach`),
- the goal-date guard chain (`when`: six null and ordering checks, e.g. `goal <= anchor.level`
  against `goal <= synchro`),
- the `lag` verdict ladder,
- the `byDate` / `isDay` horizon clamp,
- the `n` / `plural` helpers.

Only `Data`, `Gear` and `art` have page or component tests, so none of this is covered. Bugs hide
in how the page calls the pure functions.

## Direction

One module (in `pace.ts` or a new `levelPlan.ts`) takes `{ history, synchro, goal, today, byDate,
costs, rates, stock }` and returns the view model; the component renders it and keeps only
localStorage and input state.

## Benefit

Locality for the projection rules; the interface becomes the test surface, so the guard chain and
verdicts get unit tests.

## Open questions

- Where the localStorage keys (`GOAL_KEY`, `DATE_KEY`) live: component or module.
- Whether `Outpost.vue`'s 146-line script has the same shape (not reviewed).
