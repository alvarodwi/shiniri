# 0024: Level-up projections count from the last logged milestone

## Context

The Outpost Pace note put level 821 on 26 Dec while the sheet's estimate said 17 Dec. The note
counted from today at the Profile synchro level, so the goal date slid later every day without a
level-up. The verdict counted from the Profile reading, whose date is when `watch` read it, not when
the level landed, so it said "Right on pace" while about 3 levels behind.

## Decision

- `goalDate`, `levelBy`, `paceHorizon` and `behind` (`ui/src/services/outpost/pace.ts`) all count
  from the last LevelLog milestone (level and date), as the sheet does.
- A goal date already passed reads "overdue by N days".
- The pace averages the whole log, as the sheet's `AVERAGE` over `LevelLog` does.
- A date drops its part-day, as the sheet does, so both give the same day. `levelBy` is the inverse
  of `goalDate`: the highest level landing on or before a date.
- The Profile or typed synchro level only sets the reach line and the default goal.

## Rejected

- Counting from today: never shows an unreachable date, but hides the lag inside the date.
- Counting from the newest of milestone and Profile reading: the reading's date isn't a level-up date.

- Averaging a recent window: reacts faster to a change of speed, but gives other dates than the sheet.

## Consequence

An unlogged level-up reads as behind until it is logged. The average is slow to notice a change of
speed, and differs from the Level tab chart's, which covers only the plotted stretch.
