# Modes: campaign and tower progress, and a tower shard simulation

Status: ready-for-agent

Branch: `feat/modes-page`, cut from `develop`. UI only. Read-only on the sheet: no contract change, no
manual sheet step, nothing for the real sheet before release.

## Problem Statement

The daily `Profile` snapshot already holds my campaign stage and every tower floor, but nowhere shows
them together, and nothing answers "when will I have N shards of this manufacturer mold?". The Molds
page shows the shards I hold now; the Facts page knows the tower rotation. I want one page that shows
where my campaign and towers stand and projects how long each manufacturer tower takes to give N
normal or Perfect shards.

## Solution

A read-only **Modes** page at `/journal/modes`, last in the Journal nav group (the name matches the
Stats report's Modes section, which holds Campaign and Tower). Two parts:

1. **Progress**: from the latest `Profile` row, the Easy, Normal and Hard campaign stage, the Tribe
   tower floor, and the four manufacturer tower floors, each tower shown against its floor cap.
2. **Shard simulation**: one shared N (default 50). For each manufacturer tower, a day-by-day
   projection of the normal and Perfect shards, giving the number of days and the date N is reached.

## User Stories

1. As the owner, I want a Modes page in the Journal nav, so that I find it next to the other pages.
2. As the owner, I want the latest campaign stage for Easy, Normal and Hard, so that I see how far each goes.
3. As the owner, I want the Tribe and four manufacturer tower floors, each against its cap, so that I see how much is left.
4. As the owner, I want to enter N once, so that every tower and both variants answer the same question.
5. As the owner, I want days and a calendar date for each tower and variant, so that I can plan.
6. As the owner, I want shards I already hold to count towards N, so that "reached" shows when I already have enough.
7. As the owner, I want "not before cap (X shards at max)" when a tower runs out of floors first, so that I know it needs a cap raise.
8. As the owner, I want a note when the latest `Profile` row is older than today, so that I know the baseline is stale.
9. As the owner, I want the weekly pace (+9 floors, or +6 for Pilgrim) shown, so that the assumption is visible.
10. As the owner, I want a tower with no usable `Profile` data to read "no data", so that the page never guesses.

## Implementation Decisions

- **Reads only.** `cachedSheetsApi`; reads `Profile` and `Mold` (through the existing Molds read). No writes, no new tab.
- **Shared tower module.** Move `OPEN` (open weekdays per manufacturer tower) and `DAILY_LIMIT` out of
  `services/stats/towerFacts.ts` into one module under `services/` that `towerFacts.ts` and the new
  service both import. Do not copy them. Add the floor caps there: manufacturer 1550, Tribe 1650,
  "as of the 2026-10-29 patch". The owner bumps them by hand each season.
- **Reuse shard logic.** Baseline shards come from `towerShardsOf`, floors from `towerGain`
  (`services/molds/moldRows.ts`), so the page agrees with the Molds page. Gain per floor: 1 shard, 5 on
  every 5th floor (normal); 5 on every 20th floor, every 30th for Pilgrim (Perfect).
- **Baseline.** A `Profile` row dated D holds the floor at the start of D, because it is pooled before
  that day's tower run. Baseline floor and shards are the latest row's. The first simulated day is
  D, counted in full if it is an open day. If the latest row is older than today, the first simulated
  day is today with that older floor, and the page says "Profile last pooled on <date>".
- **Simulation.** Step one day at a time. On each open day of the tower, climb `DAILY_LIMIT` (3) floors,
  adding `towerGain` for the floors passed, until shards reach N or the floor reaches the cap. Result:
  number of days, the date, or "reached" when the baseline already holds N, or "not before cap (X shards
  at max)". No future cap raises are modelled. Weekly pace is a note derived from the rotation (3 open
  days a week x 3, or 2 x 3 for Pilgrim).
- **Skipped days.** Not detected and not used. The simulation assumes every open day is fully cleared.
- **Page.** `pages/Modes.vue` with components in `components/modes/`, pure logic in `services/modes/`,
  following Outpost (read-only, newest `Profile` values). Phone-first, no long lists. Route in
  `router/index.ts`, link in `router/nav.ts` (icon of the implementer's choice from the Phosphor set the
  nav already uses), a mock fixture check in `services/mock/fixtures.ts` if the mock `Profile` lacks tower columns.
- **Campaign.** Shown as the stage text the CLI stored (`50-36`); no parsing.
- **Docs.** Add `docs/state/ui-modes.md`, and update `ui-navigation.md` and the `CLAUDE.md` state-doc list.
  `GLOSSARY.md` already has the new term "Floor cap".

## Testing Decisions

Vitest next to the source, for the pure service only (page and components are checked by hand on the mock):

- Simulation: reaches N on the right day for normal and Perfect; a Perfect milestone falls on floor 20,
  and on floor 30 for Pilgrim; a non-open weekday adds nothing; Pilgrim opens Wed and Sun only.
- Start day: a row dated today on an open day counts that day; a stale row starts today.
- Baseline already at or above N reads "reached"; hitting the cap first reads "not before cap" with the reachable total.
- A tower with no `Profile` floor reads "no data".
- `towerFacts.ts` tests still pass after the constants move.

## Out of Scope

- Modelling cap raises, or a cap stored in the sheet or the CLI.
- Detecting skipped days, or changing how `Profile` is pooled.
- Tribe tower shards (it gives none), HQ shards, and any write.
- Charts.

## Further Notes

The cap constant is a manual bump each time the game raises it (about every three months).
