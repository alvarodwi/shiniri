# Gacha Recap (Gacha tab of `/stats/recap`, `pages/RecapGachaPage.vue`)

## Purpose

A read-only Gacha page showing what the gacha side did over the last 7 and 30 days. It copies the
Journal recap (`ui-recap.md`): the Week | Month span shared with the Journal tab, one `StickyNote`,
count-up headline (the span's recruit pulls, Social + Event + Ordinary; molds not counted), zero rows
hidden. An empty balance section says "No change"; the event sections (Molds opened, Pulls, Spending,
`EVENT_SECTIONS`) say "None". Nothing is written. Paths are under `ui/src/`.

## Public surface

- Page: `pages/RecapGachaPage.vue`, the Gacha tab of `pages/RecapPage.vue` (nav in `router/nav.ts`,
  `nav.test.ts`, route in `router/index.ts`). Under the note: a "Nikke obtained" strip (portraits as `photo-sticker` prints, tilted
  by index) and a "Costumes" strip, neither counted in the headline. Its styles are a copy of `RecapJournalPage.vue`'s on purpose.
- Logic: `services/recap/gachaRecap.ts#gachaRecap(cols, costumes)` returns `{ asOf, columns: [Week, Month] }`
  or `null` (fewer than two snapshots). Each column is a `RecapColumn` (without `floors`) plus `pulls` (the headline), `nikkes` and `costumes`.
  `GACHA_RECAP_READS` lists the tabs read. Tests: `services/recap/gachaRecap.test.ts`.
- Store: `stores/gachaRecapStore.ts`. Core tabs go through `useStatsStore().load` (`readTabs`) and the shared stats cache.
  `readCostumes` and `readNikkes` (icons) are read directly and are optional: a failure sets `artMissing`
  and only drops the art. A core failure shows the error and a Retry tape.
- Shared with the Journal recap: `services/recap/period.ts` (`snapshots`, `period`) and the
  row view in `services/sheets/tabReader.ts` (`datedRows`, `num`, `text`). Shard balances come from
  `hqShardsOf` / `towerShardsOf` (`services/molds/moldRows.ts`) over the Mold and Profile tables, `RecapRow`/`RecapSection` types from `recap.ts`.

## Invariants and rules

- Anchored on the latest `Profile` snapshot, baseline and span text as in `ui-recap.md`.
- Two kinds of row. A balance row has a signed change and "now X"; an event row has a plain count
  and its label says what happened ("HQ Molds opened", "SSR from Social, 60 pulls").
- Sections: Gems and vouchers, Mileage, Molds opened, Shards, Pulls, Spending. Zero changes and blank
  baseline or latest cells give no balance row, except that a balance followed by a "<label> spent"
  row shows at 0 (`withSpent`).
- Spent rows: Gems from `Event` + `Ordinary` `gems`; Recruit vouchers from `Ordinary` `tickets`;
  Advanced recruit vouchers from `Event` `tickets`; Gold/Silver mileage from `Exchange` rows of that
  source × `SPARK`.
- Molds opened: per `moldType` (`openedLabel`, singular for one). Shards: HQ and tower shard balances at both ends via
  `hqShardsOf` and `towerShardsOf` (`services/molds/moldRows.ts`, their `upTo` cutoff, inclusive), plus
  an "X shards spent" row per opened type that costs shards (HQ Perfect and every tower mold, normal or
  Perfect: opens × 50; normal HQ opens spend none).
- Pulls: one SSR row per banner with pulls in the span, 0 SSRs included; molds as "SSR from molds, n
  opened"; one "Copies from <source>" ("Copy" for one) row per `Exchange` and per `Extra` `source` (one row per copy).
- Spending dates are plain calendar dates (`cellToIsoDate`), not game days. A "Total, n purchases" row, then per-type
  rows only when there are two or more types. A `Costume`, `Costume Gacha` (a one-off purchase despite
  the name), `Event Pass` or `Mission Pass` purchase in the span gains its costume.
- Row art: `ROW_ART` in `RecapGachaPage.vue` by label, drawn by the shared `RecapLine`: currency icons for gems, vouchers and mileage and their spent rows (advanced vouchers have their own), `moldArt` for mold rows. HQ shards use `perfect_hq_mold`; tower shards follow the normal or Perfect corp mold. SSR rows, copies rows and section titles have none.
- Costume art: `matchCostume` takes the owned `CostumeDatabase` costume of that Nikke (matched by name)
  released nearest on or before the purchase, `priceUsd` breaking a tie. No match gives a text row, no guess.
  If it mismatches, add a `costumeId` cell to `Spending` (not built).

## Gotchas

- The shard cutoffs compare ISO dates of the rows, while the span edges are game days, so mold rows
  right at a day boundary can land on the other side.
- "Copies from" labels come from the `Exchange` and `Extra` `source` text.

## Known gaps

- `CostumeDatabase` is not read through the shared cache.
- Tests cover spans, balance/spent pairing, mold counts, copies, mileage spent, spending, costume gain and matching, Nikke strip. `pages/RecapPage.test.ts`
  covers the page, its art and its failures. Tower shard rows are not covered.
- `column()` is one long function.
