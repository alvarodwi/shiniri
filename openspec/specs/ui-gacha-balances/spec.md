# UI forms: Gacha balance previews

## Purpose

The "After this save" balance tally on the pull forms: gold and silver mileage, gems, vouchers, HQ
Perfect shards and tower shards. The forms themselves are in `ui-gacha/spec.md`. All paths are under
`ui/src/`.

## Requirements

### Requirement: Previews never block

Balance previews SHALL show live before Save and never block it.

#### Scenario: Negative after

- **WHEN** the entry would take a balance below 0
- **THEN** a warning shows and Save stays available

### Requirement: Mileage balance

Mileage SHALL be the latest `Profile` row plus the pulls and minus the exchanges dated after its game day.

#### Scenario: Same-day rows

- **WHEN** a pull is dated on the snapshot's game day
- **THEN** it is not counted and the preview names the snapshot date

#### Scenario: No snapshot

- **WHEN** there is no dated Profile row
- **THEN** the preview is hidden

### Requirement: Gems and vouchers

Gem and voucher balances SHALL be the latest `Profile` row minus what later rows spent.

#### Scenario: Unlogged income

- **WHEN** gems are earned after the snapshot
- **THEN** the balance doesn't rise until the next snapshot

### Requirement: HQ shards

HQ shards SHALL be counted from the dated game reading in `HQ_SHARDS_AT`.

#### Scenario: HQ Mold bust

- **WHEN** an HQ Mold gives no SSR
- **THEN** 12 shards are added

### Requirement: Tower shards

Tower shards SHALL be counted from the dated game reading in `TOWER_SHARDS_AT`, the floors climbed since and the molds opened.

#### Scenario: One tower blank

- **WHEN** a tower column has no floor to count from
- **THEN** only that tower is dropped

## Notes

### Detail: Previews never block

Side-effect previews show live, before Save, and never block it. Event shows gold mileage, Ordinary
silver (1 per pull), Exchange the picked mileage at −`SPARK` (200) per copy (none for Union Chip),
Molds the HQ Perfect shards when HQ Mold (+12 per bust, `amount − names`) or HQ Perfect Mold
(−50 per open) is picked, and the tower shards when a manufacturer mold, normal or Perfect, is picked
(−50 per open). Each row carries a mold icon (`Effect.icon`, `moldArt`: `perfect_hq_mold` for HQ shards, the opened variant for towers). Each shows
before → after, a bar toward the next 200 (or 50), and a count of what's ready; a negative after is
a warning instead of a bar.

### Detail: Mileage balance

Mileage (`mileageBalance`): the latest dated `Profile` row (CLI-written, once a day), plus `pulls` of
Event (gold) or Ordinary (silver) rows dated after its game day, minus 200 per `Exchange` row of
that source dated after it. Same-day rows are skipped (no time to order them), so the balance can
trail by that day's logs; the preview says "Since Profile <date>". Extra and Social earn nothing.
No dated Profile row, or a failed read, hides the preview. All four tabs are read on every
load of Event, Ordinary and Exchange (`readMileages`), with no cache. A form loads again when it is shown after another pull form
saved.

### Detail: Gems and vouchers

Gems and vouchers (`stockBalance`, same read as mileage): the latest dated `Profile` row (`paidGems` +
`freeGems`; `advRecruitVouchers` on Event; `recruitVouchers` on Ordinary), minus `gems`/`tickets` of
`Event` and `Ordinary` rows dated after its game day (gems from both tabs; Event vouchers from Event only,
Ordinary vouchers from Ordinary only). Income and `Spending` purchases aren't logged, so the balance only
falls between snapshots. The preview subtracts the typed entry and warns, never blocks, below 0. On Event and Ordinary the
gems and voucher previews sit above the mileage one.

### Detail: HQ shards

HQ shards (`hqShardsOf`): `HQ_SHARDS_AT` (a count read in game, with its date) plus 12 per HQ Mold
bust minus 50 per HQ Perfect open, over `Mold` rows dated on or after that date, read on every Molds
load. The log alone can't reproduce the game count: from the first HQ row it ends 22 shards off
modulo 50, so whole-mold gifts don't explain it either. When the preview drifts from the game,
read the game and edit `HQ_SHARDS_AT` (a release). Yellow Mold busts give none.

### Detail: Tower shards

Tower shards (`towerShardsOf`, `towerGain`): the eight Pilgrim/Elysion/Missilis/Tetra normal and
Perfect balances. `TOWER_SHARDS_AT` (a game reading with its date) plus the floors climbed between
the `Profile` tower row on or before that date and the newest one (per floor 1 shard, 5 on every 5th;
Perfect 5 on every 20th, Pilgrim every 30th), minus 50 per mold opened in `Mold` rows dated after
that date. A tower column with no floor to count from drops only that tower. The reading is end of day, and a Profile row counts that day's floors whole. The newest
row is used as is. No Profile row to start from, or a failed read, hides the preview (`tower` in
`moldsStore`). Drift is fixed by editing `TOWER_SHARDS_AT` (a release).

### Public surface

- Side-effect previews: `components/SideEffectPreview.vue`, one tally per form ("After this save"; a row shows only its balance until the entry changes it, and the heading reads "Balance" while nothing does)
  taking a `rows` list (falsy rows skipped), fed by `readMileages` in `services/mileage/mileage.ts`
  and `hqShardsOf` in `services/molds/moldRows.ts`. A row the save changes gets a dotted pencil track
  (`.step-track`, from `balanceTrack`): a spend is hatched against what the balance had, a gain is
  inked inside the step toward the next pull or spark; an unchanged row has none; the "since Profile" remark prints once per distinct
  snapshot date, naming the rows only when dates differ.

### Gotchas

- The side-effect previews always add the entry being typed, even a backdated one the Profile
  snapshot already counts.

### Known gaps

- Mileage previews skip rows dated on the Profile snapshot's own game day, so the balance can trail by
  that day's logs until the next snapshot.
- `HQ_SHARDS_AT` and `TOWER_SHARDS_AT` are game readings kept in code; it needs a manual recalibration and a release
  whenever the preview drifts.
