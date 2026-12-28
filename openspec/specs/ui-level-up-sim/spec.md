# Level-up sim (Outpost tab, `/journal/outpost?tab=sim`)

## Purpose

How far synchro level-ups go with what you have, and the goal read through the level-up pace
(GLOSSARY.md: Level-up simulation, Reach, Level-up pace, Behind schedule). Part of the Outpost page
(`ui-outpost/spec.md`, which owns the tabs, the shared `mode`, the box counts and the sheet reads).

## Requirements

### Requirement: Costs from the sheet

Level costs SHALL come from the `LevelTable` block, checked by its headers.

Costs are `LevelTable`, `Metadata!Y:AB` (`level, credit, battledata, coredust`), read by
`readLevelCosts` the same way as the rates (header row found by its `level` cell, headers checked
verbatim). Row N is the cost to go from synchro level N to N+1. A bad read shows an error in this
tab only. Rows past 1000 are appended by the owner; no code change is needed.

#### Scenario: Bad block

- **WHEN** a header differs
- **THEN** an error shows in this tab only

### Requirement: What is in hand

Stock SHALL default to the newest full Profile snapshot, and typed values SHALL NOT be saved.

In hand: credits, battle data and core dust from the newest Profile row that has all three
(`readLatest`), its date shown as ISO (the sheet returns a serial; `cellToIsoDate`). The synchro level is the newest non-empty `Profile.synchroLevel`.
Every field can be typed over; none of it is saved.

"Edit what you have" starts open when there is no synchro level or no full snapshot.

#### Scenario: No full snapshot

- **WHEN** no row has all three resources
- **THEN** "Edit what you have" starts open

### Requirement: Resources to use

The toggle SHALL pick what is spent: the hand, plus boxes, plus funds.

#### Scenario: No rates

- **WHEN** the outpost rates are missing
- **THEN** boxes and funds count as nothing and a hint says so

### Requirement: Goal answer

The goal note SHALL say what is short for the goal level.

#### Scenario: Short on one

- **WHEN** only battle data is short
- **THEN** the verdict is "Short on Battle Data." with the missing amount and the 1H boxes that cover it

#### Scenario: Covered

- **WHEN** all three are covered
- **THEN** the verdict is "You have enough."

### Requirement: Reach

The reach line SHALL name the level the stock gets to and what stops it.

#### Scenario: Table ends

- **WHEN** the table has no next row
- **THEN** the line says "The level table ends there."

### Requirement: Pace projections

Pace SHALL be days per level averaged over the whole level log, projected from the last logged milestone, with any part-day dropped from a date.

#### Scenario: Part-day dropped

- **WHEN** level 820 was logged on 18 Dec 2026 and the pace is 2.28 days a level
- **THEN** level 841 lands on 3 Feb 2027

#### Scenario: Typed synchro level

- **WHEN** the owner types another synchro level
- **THEN** no date moves

#### Scenario: Too far out

- **WHEN** the goal is more than 200 levels past the milestone
- **THEN** the note says it is too far out to guess

### Requirement: Pace note

The Pace note SHALL give how far ahead or behind the account is, the last logged level with its date, the average days for five levels and for one, and a table of upcoming levels with their date and days from today.

#### Scenario: Rows of the table

- **WHEN** the last logged level is 820
- **THEN** the rows are 821 to 825, then 841, 861, 881, 901, 921 and 941, then the lookup row

#### Scenario: Next block of twenty

- **WHEN** the last logged level is 840
- **THEN** the sixth row is 861

#### Scenario: Date passed

- **WHEN** a row's date was 8 days ago
- **THEN** its days from today read -8

#### Scenario: One level due

- **WHEN** the account is one level behind
- **THEN** the verdict is "Due a level-up."

#### Scenario: Too few milestones

- **WHEN** fewer than two milestones are logged
- **THEN** the note says "Log two level-ups to see a pace."

### Requirement: Goal date

The goal note SHALL say when the goal level lands at the level-up pace.

#### Scenario: Goal ahead

- **WHEN** the goal lands on 3 Feb 2027
- **THEN** the goal note says "Around 3 Feb 2027 at your pace."

#### Scenario: Date passed

- **WHEN** the goal's date was 8 days ago and the goal is not reached
- **THEN** the goal note gives that date as overdue by 8 days

#### Scenario: Goal too far out

- **WHEN** the goal is more than 200 levels past the last logged level
- **THEN** the goal note says it is too far out to guess

#### Scenario: No date to give

- **WHEN** there is no pace, or the goal is not above both the synchro level and the last logged level
- **THEN** the goal note shows no date line

### Requirement: Level or date lookup

The last row of the pace table SHALL take a level or a date and fill in the other, and SHALL remember on the device whichever was entered last.

#### Scenario: Level typed

- **WHEN** the owner types a level
- **THEN** the row shows the date it lands on and the days from today

#### Scenario: Date picked

- **WHEN** the owner picks a date
- **THEN** the row shows the highest level landing on or before it, and the picked date stays

#### Scenario: Level and date agree

- **WHEN** a typed level gives a date, and that date is then picked
- **THEN** the row shows the same level

#### Scenario: Limit follows the log

- **WHEN** the last logged level goes from 820 to 825
- **THEN** the highest level the row takes goes from 1020 to 1025

#### Scenario: Out of range

- **WHEN** the level is not between one and 200 above the last logged level, or the date is before today or past the date of that highest level
- **THEN** the other field stays empty and the note names the range

#### Scenario: Remembered value has expired

- **WHEN** the remembered date has passed, or the log has reached the remembered level
- **THEN** the row starts from the date 30 days from today

## Notes

- The rules are `ui/src/services/outpost/levelUpSim.ts`: `simGoal` (the Goal note: `state`
  `noGoal | reached | unpriced | ready`, per-resource rows, verdict, covered and reach sentences)
  and `simPace` (the goal note's date line, and the Pace note: verdict, header lines, table rows and
  lookup row; null without a pace), plus
  `nextMilestone` and `isDay`. Pure, with the sentences built there; tests in `levelUpSim.test.ts`.
  `pace.ts` and `outpost.ts` hold the maths they combine.
- `ui/src/components/outpost/LevelUpSim.vue` keeps only inputs, `localStorage`, today and
  `levelStore`, and renders what the two functions return.

### Detail: Resources to use

Order on the tab: goal level (with "You're at synchro level N.", or a note to type one when none
is logged), the Resources to use toggle (`TapGroup`: In
hand, + Boxes, + Funds, default In hand, the shared `mode`), the goal note, the
reach remark, then a collapsed "Edit what you have" holding the synchro level and the three in-hand
fields. The toggle is a ladder and picks what the goal note and the reach remark spend: the hand, the hand plus the box
totals, or those plus the investment funds, all at the outpost level (boxes and funds count as
nothing, with a hint, when there are no rates). The key once held `true` or `false`; a stored
`true` reads as + Boxes.

### Detail: Goal answer

Goal level (`shiniri.outpost.goal` in `localStorage`, default the next multiple of 5 above the
synchro level, `levelUpSim.ts#nextMilestone`): `needFor`
sums the costs up to it. One note answers it, goal first (pink, `simGoal`): "Level N" (the number in the mincho at
chapter-title scale), a bold verdict ("Short on all three.", "Short on Battle Data.", "You have
enough."; a shortfall gets a wavy ink underline, like Equip's "unlogged"), then one row per
short resource only: the missing amount, and under it the resource's crate sticker (`caseArt`)
with "≈ 13 1H boxes" ("more 1H boxes" once boxes or funds are already counted; `oneHourBoxes`,
rounded up, hidden without rates or when a 1H box is worth 0). Covered resources share one line
("Credits covered.", or the spare amounts when all three are). No error colour: the verdict says
short. Under the verdict, before the reach line, `simPace`'s `goalLine` dates the goal: "Around 3 Feb 2027 at your
pace." (the year only when it isn't this one), "…, overdue by 8 days." once the date has passed, or
"Level 1021 is too far out to guess." past the cap. There is no line without a pace, or for a goal not
above both the synchro level and the last milestone; the Pace note alone says the level log is loading
or failed. "Show the working" folds a Need table with In hand, then Boxes and Funds columns as far as the mode reaches.

### Detail: Reach

Reach line: `levelUps` walks the table from the synchro level, paying all three resources
per level, and stops at the first level it can't pay (`stoppedBy`) or when the table has no row.
It sits in the goal note under the verdict (also under the goal note's empty states): two lines,
where you stop ("What you have now gets you to level 810 (+7).", "with the boxes", "with boxes and funds" by mode, or "…leaves you at level 803.")
and why ("Credits runs out first.", the name kept unbroken, or "The level table ends there.").

### Detail: Pace projections

`levelPace`: days per synchro level over the whole level log (`levelFacts.ts#daysPerLevel`), the same
number as the sheet's average while every logged step is 5 levels. The Level-up pace fact and the Level
tab's chart keep their own windows, so they can show another average.

Projections start from the last LevelLog milestone (level and date), as the sheet's own estimate
does, and stop at 200 levels (`MAX_LEVELS`): `goalDate` (the part-day dropped, as the sheet does, with a
guard so float error never costs a whole day), `levelBy` (its inverse: the highest level landing on or
before a date) and `paceHorizon` (the date of the highest level, the date field's max). The Profile or
typed synchro level never moves a date; it only sets the verdict, the reach line and the default goal.
Today is `useToday` (`utils/today.ts`).

`behind` counts from the last milestone too: expected = `levelBy` today, so the verdict
agrees with the table's rows dated up to today.
An unlogged level-up reads as behind until it is logged (the Profile reading's date is when
`watch` read it, not when the level landed).

### Detail: Pace note

Pace note (mint, shown when there is a synchro level): an `h3` set like the goal note's, with the pace
("2.28 days a level", the number in the mincho at chapter-title scale) and a ⏳ sticker, then the bold verdict:
"3 behind pace." (two or more, wavy ink underline), "Due a level-up." (one; levels land in jumps),
"Right on pace." or "About N ahead of pace.". Under it "Last logged: 820 on 18 Dec", then
"5 levels take you 11.41 days on average", both in the body face.

Then a table: + (levels past the last logged one), Level, Date and Days (from today, which only screen
readers hear so the header fits one line on a phone; negative once passed). A gap sets off the lookup row only. Its rows are the next five levels, then six from the next block of twenty (841, 861, …), as the
sheet's; when a hand-typed last level puts that block inside the next five, it starts 20 later. Dates
show the year only when it isn't this one.

The last row (`#`) has a level field and a date field. `LevelUpSim.vue` keeps only the one entered last,
a number or an ISO date (`shiniri.outpost.paceLookup` in `localStorage`), and `simPace` works out the
other. Out of range (a level not 1 to 200 above the last logged one, a date before today or past
`paceHorizon`) the other field stays empty and a line names the range. It starts at today + 30 when
nothing is stored, the stored date has passed, or the log has reached the stored level (checked again
whenever the last logged level changes, since the log can load after the note).

Without a pace the note keeps a small "Pace" label: "Reading the level log…" while `levelStore`
loads, its error with "Read the sheet again" on a failed read, "Log two level-ups to see a pace." with fewer than two milestones.

### Goal and reach

- Mock mode seeds `Y:AB` on the same `Metadata` rows (levels 800-806) and a Profile `synchroLevel`.

### Pace

Time, from the level-up pace. The maths is `services/outpost/pace.ts` (tests `pace.test.ts`), read
through `simPace`; milestones are `levelStore.history`, so a save on the Level tab moves it at once.

- Dates are written by `ui/src/utils/prettyDate.ts`; `simPace` drops this year from them, except in the range line.

### Gotchas and gaps

- A typed synchro level under the last milestone (anchor 820, typed 815, goal 818) prices the goal
  in the goal note but gives it no date line, since the date counts from the milestone
  (ADR 0024). Pinned by `levelUpSim.test.ts` as it stands, not a decision.
- The mock's last milestone is older than today, so the mock shows "N behind pace"; the other
  verdicts are in `levelUpSim.test.ts`. The component is tested in `LevelUpSim.test.ts`, its loading and
  error states in `OutpostPage.test.ts`.
