# Gacha Recap

Status: ready-for-agent
Branch: `feat/gacha-recap` (from `develop`)

## Goal

`/gacha/recap`: a read-only page, last in the Gacha nav group, showing what the gacha side did over the
last 7 and 30 days. It copies the Journal recap (`docs/state/ui-recap.md`): Week | Month `TapGroup`,
one yellow `StickyNote` per column, count-up headline, "No change" sections, zero rows hidden.
Nothing is written. No sheet contract change and no manual sheet step. Web-only.

## Period logic (shared)

- Both columns anchor on the latest `Profile` snapshot, never on today. Baseline, span text and the
  "since <date>" fallback are the Journal recap's. Fewer than two snapshots: "Needs two daily snapshots".
- Extract the baseline/span/snapshot helpers out of `services/recap/recap.ts` and share them. The
  Journal recap's tests stay unchanged and pass.

## Note sections, in order

Rows are `{ label, value, change }` like `RecapRow`. A row is hidden when its change is 0 or a baseline
or latest cell is blank (never read as 0).

1. **Gems and vouchers**: gems (`paidGems` + `freeGems`), `recruitVouchers`, `advRecruitVouchers` from
   `Profile`: now and net change. Plus "spent on pulls" rows from `Event` and `Ordinary` (`gems`,
   `tickets`) dated after the baseline day up to the latest day. No derived "earned" figure.
2. **Mileage**: gold and silver, now and net from `Profile`. Plus sparks hit per currency: `Exchange`
   rows in the span by `source`, one copy per row (Union Chip earns none).
3. **Molds**: molds opened per family and Normal/Perfect (`Mold`). HQ shards and the eight tower shard
   balances: now and net, from `hqShardsOf` and `towerShardsOf` run with a date cutoff at the baseline and
   at latest (refactor them to take a cutoff; the mold preview calls stay as they are).
4. **Pulls**: one row per source `Social, Event, Ordinary, Mold, Exchange, Extra`. Social, Event, Ordinary
   and Mold: change is the SSR count (`totalSsr`), pulls in the label. Exchange: copies. Extra: rows.
5. **Spending**: a total row (IDR, USD, purchase count) and one row per type. A purchase belongs to its
   WIB calendar day: compare dates as plain dates, no game-day shift. Gained costumes are listed as text rows
   (`packageName`, price). A `Costume Gacha` with fewer than 6 rows shows "<Nikke> Costume Gacha · N of 6".

The headline is the row count across the five sections. Quiet column: "A quiet week."

## Strips below the note (not in the headline; each has its own empty line)

- **Nikke obtained**: `AllPulls` rows dated in the span (game-day conversion), one small picker portrait
  per Nikke with an ×N badge, "NEW" when its first copy (`copy` = 1) lands in the span. New first, then
  by copies.
- **Costumes**: medium portraits as on the Costumes page (`skinArt('mi')`, `costumeName`).
  - Gained = a `Costume`, `Event Pass`, `Mission Pass` (and legacy `…, Costume` pass) row in the span, or a
    `Costume Gacha` whose 6th row for that Nikke lands in the span (rows counted over all history up to
    the latest day). `Monthly Pass` and `Music Pack` give none.
  - Nikke name comes from `packageName` (type suffix stripped); matched exactly to
    `CostumeDatabase.nikke`, owned only. Several candidates: closest `releaseDate` on or before the
    purchase, `priceUsd` as tiebreak. No match: text row, no guess.

## Reads and failure

`Profile`, `Social`, `Event`, `Ordinary`, `Mold`, `Exchange`, `Extra`, `AllPulls`, `Spending`,
`CostumeDatabase`, through the Facts loader and the shared stats cache (`useStatsStore`), in a
`gachaRecapStore`. A failed core read shows the Journal recap's error and Retry. `CostumeDatabase` is
optional: if it fails, costumes show as text with a note that art is missing.

## Non-goals

Nikke database, Raids, calendar periods or other ranges, any write.

## Known gaps to record in state docs

- `TOWER_SHARDS_AT` drift makes the tower shard net unreliable until recalibrated.
- Costume matching is by Nikke name. If it mismatches, the owner adds a `costumeId` cell to `Spending`.
- `Profile` history starts 2026-11-19, so Month reads "since 19 Nov" until about 19 Dec 2026.

## Acceptance

- Route, nav entry (`router/nav.ts`, `nav.test.ts`) and page exist; Week/Month switch works.
- Unit tests for the new recap logic: spans, each section, the costume rules (including the 6th-row
  gacha) and the lookup fallback. `recap.test.ts` unchanged and green.
- `docs/state` updated by `/sync-state` after implementation.
