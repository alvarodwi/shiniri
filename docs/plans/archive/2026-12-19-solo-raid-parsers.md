# Solo Raid parsers: one parser per cell

Status: ready-for-agent

From architecture review ticket `2026-12-16-architecture-review/03-one-solo-raid-model.md`, grilled
2026-12-19. Branch: `feat/solo-raid-parsers` from `develop`. No sheet contract change: no CLI work,
no manual sheet step.

## Problem

Solo Raid damage is parsed four ways: `parseDamage` (Rush), `damageOf` (`damageDelta`), `Number()`
(facts), and `number()` / `withSeparators` (display, duplicated in `SoloRaid.vue` and
`RaidRush.vue`). Rank is turned from a number cell into `"x%"` text by `toRecords`, then parsed back
by `bestSeason`, `frameTier`, `RushChart` and the facts. The frame tier rule exists twice (`frameTier`
in `rush.ts`, `tier` in `soloRaidFacts.ts`), and so does the best-rank order (`bestSeason`'s key,
the facts' `rankScore`). `soloRaidFacts.ts` still indexes columns by hand (`t.damage?.[i]`).

The four damage parses only disagree on hand-typed text cells (reads are unformatted), but each new
consumer would pick one of them.

## Decisions

1. **Share cell parsers, not one record.** Facts declare only the columns they use
   (`docs/state/ui-stats.md`), and `toRecords` needs the whole row and drops rows without a
   whole-number season. So the facts keep their own row shape; both sides call the same cell
   parsers.
2. **`SoloRecord.damage` becomes `number | null`**, parsed once in `toRecords` by a new
   `damageCell(cell: unknown): number | null` in `soloRaidRows.ts`: a number cell above 0 as is, a
   text cell through `parseDamage`, anything else null. No text copy beside it: the form reads
   `store.entry.damage` (`RaidEntry`), never records. Unreadable damage displays as "—". Display goes
   through `formatCount`; `number()` (`SoloRaid.vue`) and `withSeparators` (`RaidRush.vue`) go.
   `damageOf` goes; `damageDelta` uses the numeric field. `parseDamage` stays for form validation
   and as `damageCell`'s text path.
3. **`SoloRecord.rank` becomes `{ pct: number; place?: number } | null`**, parsed once by
   `parseRank` in `toRecords` (`rankCell` goes). Blank and unreadable both read as null, so a
   hand-typed rank like "top 5%" shows "—" and the pending-rank hint in `SoloRaid.vue`. Accepted.
   One `showRank(rank)` in `soloRaidRows.ts` gives `"x%"` (two decimals) or `"#n"`; it replaces
   the facts' local `showRank` and every place that showed `s.rank` text (`RaidRush.vue`,
   `RushChart.vue`, `SoloRaid.vue`).
4. **One tier rule, one rank order**, in `soloRaidRows.ts` next to `FRAME_CUTOFFS`:
   `frameTier(rank)` (parsed rank in, 1–3 out; a placement is tier 3) and a rank comparison or score
   (any placement beats any percentage, then lower is better). Rush, `RushChart` and the facts call
   them. Tie rules stay with each caller: `bestSeason` keeps the later season, facts keep the
   earliest.
5. **Facts move to `rowsOf`.** `seasons()` in `soloRaidFacts.ts` builds its rows from `rowsOf(t)`
   with `damageCell` and `parseRank`, keeps its own row shape, and keeps sorting by month when
   `season` is not declared. Declared columns don't change.
6. **Rush's year logic stays.** `rushYears` buckets by the calendar year of column B; Recap's
   `period` is a rolling window on `Profile` snapshots. They only look alike. The review's "Rush as a
   sibling of Recap" direction is dropped.

## Files

- `ui/src/services/soloRaid/soloRaidRows.ts`: `SoloRecord`, `toRecords`, `damageCell`, `showRank`,
  `frameTier`, rank order; drop `rankCell`, `damageOf`.
- `ui/src/services/soloRaid/rush.ts`: `bestSeason`, `rushTotal` on parsed fields; `frameTier` moves
  out.
- `ui/src/components/soloRaid/RushChart.vue`, `ui/src/pages/RaidRush.vue`,
  `ui/src/pages/SoloRaid.vue`: parsed fields, `showRank`, `formatCount`.
- `ui/src/services/stats/soloRaidFacts.ts`: `rowsOf`, shared parsers, tier and order.
- Tests: `soloRaidRows.test.ts` (`damageCell` cases: number cell, separated text, slip like
  `12.5`, blank; `toRecords` parsed fields), `rush.test.ts`, `soloRaidFacts.test.ts` (a text damage
  cell with separators now counts).

## Behaviour changes

- Facts count a hand-typed damage cell with separators (`12,345,678`) instead of dropping it.
- An unreadable damage or rank cell shows "—" instead of its raw text.

## Done when

`npm run test`, type check and lint pass in `ui/`; Rush, Solo and the Solo Raid facts show the same
numbers as before on the mock sheet.
