# CLI watch: sheet steps

## Purpose

The tabs `watch` writes besides `Profile`: what each step appends, holds back and dedupes on. The loop, the
check order and the `Profile` row are in `cli-watch/spec.md`; the writer is in `sheet-writer/spec.md`.

## Requirements

### Requirement: Held rows

A sheet step SHALL hold rows with an unknown NIKKE or stage instead of writing a fallback name.

#### Scenario: Unknown NIKKE in Tower

- **WHEN** a new `Tower` row names an unknown NIKKE
- **THEN** the whole tab is held and a later check writes it once the name resolves

#### Scenario: Unknown NIKKE in a union season

- **WHEN** one season has an unknown NIKKE
- **THEN** only that season is held

### Requirement: Roster log

`RosterLog` SHALL get a row only when a NIKKE's copy count changed.

`RosterLog` appends only when a NIKKE's copy count differs from its last logged row.

`RosterLog` names come from the sheet's `NikkeDatabase`, because the owner renames collab names there.
An empty `characters` list is a failure, not "owns nothing". Do not pull gacha between the first check
of a game day and the day's end, or `DupeTracker` shows a missed log.

#### Scenario: Empty answer

- **WHEN** the `characters` list is empty
- **THEN** the step fails and writes nothing

### Requirement: Equip log

`EquipLog` SHALL get a raw row only when a NIKKE's equipped set differs from its last row.

#### Scenario: Same gear

- **WHEN** the equipped set equals the last logged row
- **THEN** nothing is appended

### Requirement: Costume database

`CostumeDatabase` SHALL still get its rows when release dates can't be read.

The news archive is updated only when there is a costume to append (an empty archive means the full
download, a few minutes). If that fails, or any article fails, the rows are still written with a blank
`releaseDate` and the log says `no release dates: ...`. `tests/sheets/test_costume.py`.

#### Scenario: News fails

- **WHEN** an article fails to download
- **THEN** the rows are written with a blank `releaseDate` and the log says so

#### Scenario: Roster call fails

- **WHEN** the owned costumes can't be read
- **THEN** nothing is written

### Requirement: Clear timestamps

`Campaign` and `Tower` SHALL write `date` as a WIB timestamp text.

`Campaign` and `Tower` write `date` as a WIB timestamp text (`'YYYY-MM-DD HH:MM:SS`, `sheets/clear.py`),
not the in-game day. This is intended and an exception to `docs/decisions/0004-sheet-names-one-cutover.md`.

#### Scenario: Clear after midnight

- **WHEN** a stage is cleared at 01:00 WIB
- **THEN** the row has that WIB date and time, not the game day

### Requirement: Union seasons are written once

A union season SHALL be written once, after it is locked.

#### Scenario: Season still open

- **WHEN** less than an hour has passed since the season's end
- **THEN** nothing is written for it

#### Scenario: Hard level 4

- **WHEN** the season reached hard level 4
- **THEN** `bossesDown` and `hpLeft` are blank and `damageDealt` is filled

### Requirement: Nikke database

`NikkeDatabase` SHALL be brought up to date on every check, whatever the daily row's state.

#### Scenario: No roledata

- **WHEN** a new NIKKE has no stored roledata
- **THEN** it is held and a later check appends it

## Notes

### Detail: Held rows

Held rows: `Campaign`, `Tower` and `UnionRaid` hold new rows with an unknown NIKKE or stage
rather than write a fallback name. The log shows `+N (held M)`.

Holds differ by tab. `Campaign` and `Tower` hold the whole tab when any new row has an unknown
NIKKE or an empty `stageName`, to keep clear order. `UnionRaid` and `UnionRoster` hold per season.
`Profile` is never held. Held rows are written on a later check once the names resolve
(`sheets/clear.py`, `sheets/union.py`).

### Detail: Equip log

`EquipLog` (journal sheet, next to `Gear`; names are read from the gacha `NikkeDatabase`) appends a raw row (`headTier, headCorp, armTier, armCorp, torsoTier, torsoCorp, legTier, legCorp`) when a NIKKE's equipped set differs from its last row. It reuses `GetUserCharacters` for the list of every owned NIKKE, lv 1 included and sends one `GetUserCharacterDetails` call for all of them (172 codes work in one call, no batching). The sheet formulas resolve manufacturers; `corp` is a raw number (`ADR 0011`).
`CostumeDatabase` writes nothing when the roster call fails, because `owned` can never be
corrected afterwards.

### Detail: Union seasons are written once

A union season is written once, after `locked()` (its end plus an hour). A season missing from
`raid_list` has no end time and is never written. `UnionRoster` `source` is `api` when the season file
has `members`, else `hits` with blank level and synchro level.

`UnionSeason` has one row per season (`season_rows`). `startDate` and `endDate` are game days.
`bossesDown` and `hpLeft` cover the bosses of the level reached; on hard level 4 (one endless boss)
they are blank and `damageDealt` is filled. Unusable level data leaves the progress cells blank.
A season held from `UnionRaid` still gets its row.

### Detail: Nikke database

`NikkeDatabase` is written on every check, not tied to the daily row, so a restarted `watch` fills it
at once. Rows go in `order`; a missing or non-integer `order` sorts last; the first of a repeated
`name_code` wins; skipped entries are logged as `entry <index>`.

`limited` is written `TRUE` for `ABNORMAL`, else `FALSE`. The owner flips seasonal limited NIKKEs by hand.

`overspec` is `TRUE` when the NIKKE's roledata has `corporation_sub_type` `OVERSPEC`. A new NIKKE
with no stored roledata is held (`held <names>: no roledata`) and a later check appends it.

### Public surface

- Sheet steps (each returns a log line):
  - `sync_clears` in `sheets/clear.py`: `Campaign` and `Tower`.
  - `sync_union` in `sheets/union.py`: `UnionRaid`, `UnionRoster` and `UnionSeason`.
  - `sync_nikke_database` in `sheets/nikke.py`: `NikkeDatabase`.
  - `sync_roster_log` in `sheets/roster.py`: `RosterLog`.
  - `sync_equip_log` in `sheets/equip.py`: `EquipLog`, right after `RosterLog`.
  - `sync_costume_database` in `sheets/costume.py`: `CostumeDatabase`, with `releaseDate` from the news
    archive (`content/news.py`, see `cli-shell/spec.md`).

### Gotchas

- The first run on an empty sheet backfills thousands of clears (about 3,700 Campaign and 5,800 Tower) in
  one request. Later clears that arrive late land at the bottom; rows are never reordered.
