# Modes page (`/journal/modes`)

## Purpose

The Modes page, read-only: the latest campaign stages and tower floors from `Profile`, and a simulation of how long a manufacturer tower takes to give N shards. It writes nothing.

## Requirements

### Requirement: Progress

The Progress tab SHALL show the newest non-blank value of each `Profile` mode column.

#### Scenario: No floor

- **WHEN** a tower has no value
- **THEN** it reads "No data" with no track

### Requirement: Shards held

Held shards SHALL be the same count as the Molds page's.

**Shards held.** From `towerShardsOf` (the Molds page's count), so the two pages agree. A tower with no
usable `Profile` floor reads "No data", and the others keep theirs.

#### Scenario: One tower unusable

- **WHEN** one tower has no usable floor
- **THEN** it reads "No data" and the others keep theirs

### Requirement: Tower simulation

The Tower Sim SHALL tell, for each tower, when the picked number of molds is reached if every open day is fully cleared.

#### Scenario: Already held

- **WHEN** the held shards cover the pick
- **THEN** the result reads "Held"

#### Scenario: Past the cap

- **WHEN** the pick needs floors past the cap
- **THEN** the result reads "Out of reach, max N molds"

#### Scenario: Old snapshot

- **WHEN** the latest `Profile` row is older than today
- **THEN** the simulation starts today and the page says when `Profile` was last pooled

### Requirement: One read for both tabs

Both tabs SHALL share one sheet read and keep their state across a switch.

**Shell.** `ModesPage.vue` reads once and keeps both tabs alive (`KeepAlive`), so the mold pick survives a tab switch. A failed read shows the message with "Try again"; "Refresh" next to the stale line drops the `Mold` and `Profile` cache entries and reads again. A hidden "Modes" h2 heads the page.

#### Scenario: Refresh

- **WHEN** the owner taps Refresh
- **THEN** the `Mold` and `Profile` cache entries are dropped and read again

## Notes

Read-only. Shows the latest campaign stages and tower floors from `Profile`, and a simulation of how
long a manufacturer tower takes to give N shards. It writes nothing. Code: `ui/src/pages/ModesPage.vue` (shell with `ChapterTabs`: Progress and Tower Sim, one sheet read shared), `ModesProgressPage.vue`, `ModesSimPage.vue`, `components/modes/ModesStale.vue` (the stale line with a Refresh),
`ui/src/services/modes/modes.ts` (reads), `ui/src/services/modes/simulate.ts` (the simulation),
`ui/src/services/tower/rotation.ts` (open weekdays, `DAILY_LIMIT`, `FLOOR_CAP`).

### Detail: Progress

**Progress.** Each value is the newest non-blank cell of its `Profile` column (`normalCampaign`, `hardCampaign`, `tribeTower`, `<corp>Tower`). Tower floors show against the cap, as two sections. Campaign is its own yellow note with Normal and Hard only (Easy is not shown): the chapter big in the mincho with a pencil underline, the stage small beside it, "No data" when blank. Towers is the pink note, a missing floor reads "No data" with no track: Tribe and each tower as a dotted track filled in ink as far as the floor has climbed, its mold riding the head (an emoji castle for Tribe), the floors to go and a percent (100% only when it is cleared). The fill runs once on load, none under reduced motion.

### Detail: Tower simulation

**Simulation.** The target is molds, not shards: 50 shards a mold (`SHARDS_PER_MOLD`), picked with a slider,
steppers and 1/5/10/All shortcuts, default 1. The slider's top is `most`, the largest `moldCeiling`
(shards held plus every floor to `FLOOR_CAP.maker`, in whole molds) over every tower and kind, so
the pick is always reachable somewhere. Above a tower's own ceiling a result reads "Out of reach, max N molds" ("none left" at 0), and a line above the list says so when no tower reaches the pick in a kind. The tab leads with the answer: the heading "When each tower gives N molds", the dot key, then a row per tower ("from floor N" beside the name, a dotted track, Normal and Perfect results; the soonest day per kind is bold when towers differ). Held sits at the track's start, out of reach as a dashed dot at its far edge. The Molds wanted note (picker) follows, its mold stack up to 5 and hidden below `sm`. The weekly haul is one line at the bottom (floors a week, the per-tower pace). For each tower, normal and Perfect: every open day from the
start is fully cleared (3 floors), shards come from `towerGain`, a floor at a time so the floor that
crosses N is exact. Result: "Held" (already held), a date with "floor N, in D days" (or "today")
below it, or "Out of reach". The start is the latest
`Profile` row's day (Profile is pooled before the tower run, so that day's clears still count). When
that row is older than today (`useToday`) the days between are unknown, so the start is today and the page says when
`Profile` was last pooled. Future cap raises are not modelled.

**Floor cap.** `FLOOR_CAP` is a constant bumped by hand: 1550 for manufacturer towers, 1650 for Tribe,
as of the 2026-10-29 patch. The game raises both by 100 about every three months.
