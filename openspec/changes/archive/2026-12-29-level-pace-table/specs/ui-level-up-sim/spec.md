# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
