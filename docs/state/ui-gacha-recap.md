# Gacha Recap (Gacha tab of `/stats/recap`, `pages/RecapGacha.vue`)

## Purpose

A read-only Gacha page showing what the gacha side did over the last 7 and 30 days. It copies the
Journal recap (`ui-recap.md`): Week | Month `TapGroup`, one yellow `StickyNote`, count-up headline,
"No change" sections, zero rows hidden. Nothing is written. Paths are under `ui/src/`.

## Public surface
- Page: `pages/RecapGacha.vue`, the Gacha tab of `pages/Recap.vue` (nav in `router/nav.ts`, `nav.test.ts`), route in
- Page: `pages/GachaRecap.vue`. Last in the Gacha nav group (`router/nav.ts`, `nav.test.ts`), route in
  `router/index.ts`. Under the note: a "Nikke obtained" strip and a "Costumes" strip, neither counted in
  the headline. Its styles are a copy of `Recap.vue`'s on purpose.
- Logic: `services/recap/gachaRecap.ts#gachaRecap(cols, costumes)` returns `{ asOf, columns: [Week, Month] }`
  or `null` (fewer than two snapshots). Each column is a `RecapColumn` plus `nikkes` and `costumes`.
  `GACHA_RECAP_READS` lists the tabs read. Tests: `services/recap/gachaRecap.test.ts`.
- Store: `stores/gachaRecapStore.ts`. Core tabs go through the Facts loader and the shared stats cache.
  `readCostumes` and `readNikkes` (icons) are read directly and are optional: a failure sets `artMissing`
  and only drops the art. A core failure shows the error and Retry.
- Shared with the Journal recap: `services/recap/period.ts` (`snapshots`, `period`, `datedRows`, `num`,
  `blank`), `RecapRow`/`RecapSection` types from `recap.ts`.

## Invariants and rules

- Anchored on the latest `Profile` snapshot, baseline and span text as in `ui-recap.md`.
- Sections: Gems and vouchers, Mileage, Molds, Pulls, Spending. Zero changes and blank baseline or latest
  cells give no row. Gems spent come from `Event` and `Ordinary` rows in the span.
- Molds: opened counts per `moldType`, plus an "X shards spent" row per opened type that costs shards (HQ Perfect and every tower mold, normal or Perfect: opens × 50; normal HQ opens spend none), plus HQ and tower shard balances at both ends via
  `hqShardsOf` and `towerShardsOf` (`services/molds/moldRows.ts`, their `upTo` cutoff, inclusive).
- Spending dates are plain calendar dates (`cellToIsoDate`), not game days. A costume counts as gained
  when its 6th `Costume Gacha` row for that Nikke (counted over all history up to latest) lands in the
  span, or for a `Costume`, `Event Pass` or `Mission Pass` purchase in the span. Unfinished gacha
  shows as "<Nikke> Costume Gacha · n of 6".
- Row art: `ROW_ART` in `RecapGacha.vue` by label, drawn by the shared `RecapLine`: currency icons for gems, vouchers and mileage, `moldArt` for mold rows. HQ shards use `perfect_hq_mold`; tower shards follow the normal or Perfect corp mold. Nikke-named SSR rows, counts and section titles have none.
- Costume art: `matchCostume` takes the owned `CostumeDatabase` costume of that Nikke (matched by name)
  released nearest on or before the purchase, `priceUsd` breaking a tie. No match gives a text row, no guess.
  If it mismatches, add a `costumeId` cell to `Spending` (not built).

## Gotchas

- The shard cutoffs compare ISO dates of the rows, while the span edges are game days, so mold rows
  right at a day boundary can land on the other side.
- `Gold sparks hit` labels come from the `Exchange` `source` text.

## Known gaps

- `CostumeDatabase` is not read through the shared cache.
- Tests cover spans, mold counts, sparks, spending, costume gain and matching, Nikke strip. They do not
  cover shard rows, Mileage Profile rows, or the store's failure path.
- `column()` is one long function.
