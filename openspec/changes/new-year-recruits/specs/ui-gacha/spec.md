# Spec Delta

## ADDED Requirements

### Requirement: Guaranteed SSR hits

A `Guaranteed SSR` entry SHALL accept any number of SSRs, including none.

#### Scenario: Step Up with no SSR

- **WHEN** Info, 31 pulls and 6600 gems are filled in and no SSR is picked
- **THEN** one row is saved with `totalSsr` 0 and a blank `ssrDetails`

#### Scenario: Pulls missing

- **WHEN** the pulls are blank or 0
- **THEN** the entry can't be saved

### Requirement: Info suggestions

For `Guaranteed SSR`, Info SHALL suggest the New Year Step Up and selector box texts, while any other text can still be typed. A December date SHALL suggest the next year.

#### Scenario: January entry

- **WHEN** the type is `Guaranteed SSR` and the date is 2027-01-01
- **THEN** Info suggests `Step Up 2027` and `New Year SSR Selection Box 2027`

#### Scenario: Last game day of the year

- **WHEN** the date is 2026-12-31
- **THEN** the suggestions carry 2027

#### Scenario: Other type

- **WHEN** the type is `Welfare Unit` or `Welfare Pass`
- **THEN** Info suggests nothing

#### Scenario: Suggestion picked

- **WHEN** a suggestion is picked
- **THEN** only Info changes

## MODIFIED Requirements

### Requirement: Pools by source

Each form SHALL offer only the SSRs its source can give.

#### Scenario: Mold changed

- **WHEN** the mold type changes after a pick
- **THEN** picks outside the new pool are dropped

#### Scenario: Bonus Recruit

- **WHEN** the Exchange source is `Bonus Recruit`
- **THEN** only Liter, Naga, Alice, Tia, Helm, Moran and Mast: Romantic Maid are offered, and no mileage preview is shown
