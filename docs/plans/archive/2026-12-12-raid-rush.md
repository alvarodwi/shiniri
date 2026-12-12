# Raid: Rush, a yearly recap of Solo Raid

Status: ready-for-agent

Branch: `feat/raid-rush`, cut from `develop` after `fix/solo-raid-rank-optional` has merged (Rush
must show blank ranks as "—"). UI only, read-only. No sheet contract change, no new tab, no writes,
no CLI change, no manual sheet step.

## Problem Statement

Solo Raid is logged one season at a time, and the record shows one season at a time. Nothing shows
how a whole year of Solo Raid went. Raid Rush is a new mode in 2026, built around a year of
Solo Raid, so the existing SoloRaid tab already holds what a yearly recap needs.

## Solution

A third tab on the Raid page, **Solo · Rush · Union**, labelled `Rush`. It reads the SoloRaid rows
the Solo view already loads and shows one calendar year at a time:

- a line chart of rank % per season, better ranks higher, with guide lines at 3% and 10%;
- a table of that year's seasons (12 at most), newest first.

## User Stories

1. As the owner, I want a Rush tab next to Solo, so that the year's recap sits beside the season form.
2. As the owner, I want to pick a year from 2026 on, offered only where I have data, so that I never land on an empty recap or a year before Raid Rush existed.
3. As the owner, I want Rush to open on the current year, or the latest year with data, so that the useful year is first.
4. As the owner, I want a chart of my rank % across the year's seasons, better ranks higher, so that I see the trend at a glance.
5. As the owner, I want leaderboard placements (`#n`) shown at the top of the chart, labelled, so that they stand out as the best results.
6. As the owner, I want a season with no rank yet left as a gap, so that a pending rank doesn't read as a result.
7. As the owner, I want guide lines at 3% and 10%, so that I see which seasons earned a tier 3 or tier 2 frame.
8. As the owner, I want a table of the year's seasons (season, month, boss, weakness, damage, rank), newest first, so that I can read exact values.

## Implementation Decisions

**Navigation** (`ui/src/services/unionRaid/raidView.ts`, `ui/src/pages/Raid.vue`)

- `RaidViewKey` becomes `'solo' | 'rush' | 'union'`; `RAID_VIEWS` in that order, `{ key: 'rush',
  label: 'Rush' }`. `parseView`, `readLastView` and `rememberView` work unchanged (`?view=rush`
  works too).
- `Raid.vue` renders a new `RaidRush.vue` for `rush` inside the existing `KeepAlive`. Leaving Solo for
  Rush goes through the existing `allowSwitch` dirty check.
- No new route, nav link or redirect.

**Data**

- Rush reads `useSoloRaidStore().records` (`SoloRecord[]`, formatted text). It calls `store.load()`
  on mount if Solo hasn't loaded yet, and shows the same "Reading the sheet…" / error states.
- Year of a season: from `record.date` via `cellGameDay` (`services/stats/rules`), the way
  `soloRaidFacts.ts` reads `month`. A season with no readable date belongs to no year.
- Rank: export `parseRank` from `soloRaidFacts.ts` (or move it beside `rankText` in
  `soloRaidRows.ts`) and reuse it. Do not write a second parser. A blank rank is `null`.
- Put the year grouping in a small pure function (records → year → seasons, plus the list of
  years) in `services/soloRaid/`.

**Year stepper**

- Only years from 2026 on (`RUSH_FIRST_YEAR = 2026`, the year Raid Rush came out) with at least one
  season. Seasons dated before 2026 never show in Rush. Opens on the current year (from `gameDay()`), or the latest
  year with data when the current one has none. Reuse an existing stepper (`SeasonStepper` or
  the one Recap uses), not a new widget.

**Chart** (`components/soloRaid/RushChart.vue` or similar)

- Hand-drawn SVG, following `components/level/LevelChart.vue`. No chart library.
- x: the year's seasons in order, labelled by season number. y: rank %, flipped so lower % (better)
  is higher.
- `#n` placements sit at the top (counted as 0%, as Facts does) as a marked dot labelled `#n`.
- Blank ranks break the line (gap), no dot.
- Faint guide lines at 3% and 10%, matching the frame tiers (`tier()` in `soloRaidFacts.ts`).
- The y range covers the year's worst rank, with headroom; accessible label/summary as LevelChart
  does.

**Table**

- Columns: Season, Month, Boss, Weakness, Damage, Rank. Newest first. No notes column, no ± column.
- Damage with separators (as the Solo record note shows it); rank as the sheet shows it; blank rank
  as `—`.

## Testing Decisions

- The year grouping function: groups by date year, oldest-first seasons inside a year, skips
  undated rows and rows before 2026, lists years; picks the default year (current, else latest).
- `parseRank` keeps its existing coverage through the Facts tests; add cases only if it moves.
- `raidView` tests (if any) and `nav.test.ts` still pass; add `rush` to `parseView` coverage.
- The chart is visual: check it by running the app with mock data (a year with a placement, a blank
  rank and both guide lines in range).

## Out of Scope

- Logging Raid Rush itself (its own spec once the mode's records are known).
- A ± column, notes, or any Facts change.
- Any write, new tab or sheet change.

## Further Notes

- Docs to sync afterwards: `docs/state/ui-journal.md` (Raid page, Rush view) and
  `docs/state/ui-navigation.md` (raid view keys).
- Mock data (`services/mock`) may need SoloRaid rows across two years to exercise the stepper.
