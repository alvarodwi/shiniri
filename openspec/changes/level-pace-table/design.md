# Design

## Context

`pace.ts` holds the pace maths, `simPace` in `levelUpSim.ts` builds the note's sentences, and `LevelUpSim.vue` renders them. ADR 0024 makes every projection count from the last LevelLog milestone; that stays.

The target layout, with the owner's sheet dates (last logged 820 on 18 Dec 2026, today 28 Dec):

```
3 behind pace.                      [hourglass]
Last logged: 820 on 18 Dec
5 levels take you 11.41 days on average
1 level: 2.28 days

  +    Level    Date             Days from today
  1    821      20 Dec                -8
  2    822      22 Dec                -6
  3    823      24 Dec                -4
  4    824      27 Dec                -1
  5    825      29 Dec                 1
 21    841      3 Feb 2027            37
 41    861      21 Mar 2027           83
 61    881      6 May 2027           129
 81    901      20 Jun 2027          174
101    921      5 Aug 2027           220
121    941      20 Sep 2027          266
  #   [1001]   [4 Feb 2028]          403
```

## Goals / Non-Goals

**Goals:** the table gives the same dates as the owner's sheet.

**Non-Goals:** changing the Level-up pace fact or the Level tab's chart, which keep their own windows.

## Decisions

- **Whole-log average.** The sheet uses `AVERAGE(C:C)` for five levels and that over 5 for one, where column C of `LevelLog` is the days between logged steps. `daysPerLevel` over all time gives the same number while every step is 5 levels, so reuse it and drop `WINDOW_DAYS` and `Pace.window`. Reading column C was rejected: it adds a second source for what the dates already say. Keeping 90 days reacts faster to a change of speed, but the owner chose the sheet's average.
- **Drop the part-day.** `goalDate` floors instead of rounding, to match the sheet. This reverses the rounding point of ADR 0024. Guard the floor against float error, so a whole number of days never lands a day early.
- **One rule for both directions.** `levelBy` becomes the highest level whose `goalDate` is on or before the date. Today's `floor(days / pace)` would disagree once dates are floored: 841 lands on 3 Feb, but 3 Feb would give 840. `behind` uses `levelBy`, so the verdict equals the table's rows dated up to today.
- **Rows.** `last + 1` to `last + 5`, then six rows from `CEILING(last + 1, 20) + 1`, 20 apart, as the sheet's formula. If a hand-typed last level makes the first of those six fall inside the +1 to +5 rows, start 20 later so no level shows twice.
- **Lookup row.** State is the one value entered last, a level (number) or a date (ISO string), and the other field is derived. Store it under a new key, `shiniri.outpost.paceLookup`; the old `shiniri.outpost.byDate` is no longer read. It stays separate from Goal level, so a far level can be checked without changing the goal. Range is `last + 1` to `last + MAX_LEVELS` for levels, and today to `paceHorizon` for dates. A picked date before `last + 1` lands shows the last logged level.
- **Goal date in the goal note.** Pink answers the goal, mint is the timetable, and neither repeats the other. The goal note shows no loading or error text for the level log; the Pace note already does.
- **No fourth tab.** The only input is one row of the table, and a tab would split it from its answer or the goal from its date.

## Risks / Trade-offs

- [The table with a date input may be tight at phone width] → check at 360px; shrink the cell padding or the header text before dropping a column.
- [A log with steps other than 5 levels makes the average differ from the sheet's] → compare against the sheet's 11.41 and 2.28 on the real log before merging.
- [The whole-log average is slow to notice a change of speed, and differs from the Level tab chart's] → accepted by the owner.
