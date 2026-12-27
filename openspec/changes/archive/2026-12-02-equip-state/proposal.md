# Equipped gear state (spec)

Branch: `feat/equip-state`, from `develop` at `253d91e`.
Sheet-contract change: a new CLI-written tab. **Manual sheet step, needed on the real sheet before
release** (see "Manual sheet steps"). Decision: `docs/decisions/0011-equip-log-raw-state-in-sheet.md`.

## Goal

1. Record what every owned NIKKE has equipped (`GetUserCharacterDetails`).
2. Keep its history, append-only, like `RosterLog`.
3. Show the current state with a sheet formula, like `DupeTracker`.
4. Compare equipped gear with the `Gear` haul.
5. Show the unused gear (haul minus equipped), which is the gear sitting outside the game.

## Non-goals

Reading the game inventory; gear leaving the account other than Furnace sacrifices (recycling,
trading, selling); tier 8 and lower
in the compare; any write from the UI; per-Nikke list on the page (it stays in the sheet).

## Data

### API
`POST .../Game/GetUserCharacterDetails`, body `{intl_open_id, nikke_area_id, name_codes: [...]}`.
Examples are in `ui/blabla.yml` (`name_codes` 5011, 5075, 5129). Per NIKKE, four slots, each with
`<slot>_equip_tier` and `<slot>_equip_corporation_type`: `head`, `arm`, `torso`, `leg`.

- T10 is an evolved T9, `corporation_type` is `0`; manufacturer is the wearer's.
- T9 carries its own `corporation_type`, which can differ from the wearer's, or be `0` (not
  manufacturer gear).
- Assumed enum, same as `CORPS` in `profile.py`: 1 elysion, 2 missilis, 3 tetra, 4 pilgrim, 7 abnormal.
  **Unconfirmed**: no T9 sample exists yet. Check the first real T9 row.
- Slot names differ: API `head, arm, torso, leg` map to sheet `Helmet, Gloves, Torso, Boots`.
- `tid` (not logged): `3` + slot (1 head, 2 body, 3 arm, 4 leg) + class (1 Attacker, 2 Defender,
  3 Supporter) + suffix (`1001` T10, `0901` T9).

### `EquipLog` (journal sheet, written by the CLI)
Headers, exact: `date, nameCode, nikke, headTier, headCorp, armTier, armCorp, torsoTier, torsoCorp,
legTier, legCorp`. `nikke` comes from `NikkeDatabase`, like `RosterLog`. Raw integers, no resolving.
A row is appended when a NIKKE's eight values differ from its last logged row, or it has none. The
first run logs every NIKKE once.

Strings, verbatim from `ui/src/types/gear.ts`: classes `Attacker, Defender, Supporter`; manufacturers
`Elysion, Missilis, Tetra, Pilgrim, Abnormal` (Abnormal NIKKEs wear Abnormal gear, so it is a normal
fifth manufacturer; `NikkeDatabase` spells it `ABNORMAL`, and sheet `=` is case-insensitive); slots
`Helmet, Torso, Gloves, Boots`.

### `EquipState` (journal sheet, formula only)
One formula, header included, like `DupeTracker`. One row per NIKKE, its last `EquipLog` row, each
piece resolved to `<manufacturer>-<class>-<slot>`:
- T10: manufacturer and class of the wearer (`NikkeDatabase`).
- T9: manufacturer from `corp` through the lookup, class of the wearer. `corp` 0 is "non-manufacturer".
- Tier 8 or lower: "low tier".

### `EquipCompare` (journal sheet, formula only)
A separate tab, one row per `manufacturer, class, slot` (60 rows), plain header row so the UI reads it
as a `TabSpec`: `manufacturer, class, slot, haul, equipped, unused`.
- `haul` = rows of the same sheet's `Gear` with that triple, minus the
  `Furnace` sacrifices with that triple (`sacrifice1*` and `sacrifice2*`; two per row). A Furnace
  result is already a `Gear` row (source `Manufacturer Arms Furnace`), so it is not added again.
- `equipped` = pieces in `EquipState` resolving to that triple.
- `unused = haul − equipped`. Negative means equipped but never logged.
Exact formulas go in `docs/sheet-formulas.md` once checked on the sheet copy.

## Changes

### CLI
1. `cli/src/shiniri_cli/equip_sheet.py`: `sync_equip_log(client, openid, api, *, day, timestamp)`,
   modelled on `roster_sheet.py`. It reuses `fetch_characters` (`GetUserCharacters`) for the owned
   list and `lv`, names from `NikkeDatabase`, then `GetUserCharacterDetails` per batch, `write_rows`
   with the "changed vs last row" guard. Skips NIKKEs with `lv` 1. Batches `name_codes`; find the real
   batch limit and handle a failed batch like the other steps (a log line, never kills the check).
2. `profile.py` `_check`: call it right after the `roster()` step, inside the same
   `gacha_spreadsheet_id` branch (it still needs `NikkeDatabase` for names; it writes the journal sheet) and with the same try/except, so it runs on every :59 check that
   roster runs on (hourly until the daily mission is done or 02:59 WIB). Log line like the others.
   Without `gacha_spreadsheet_id` it is skipped. The first run logs about 200 rows at once; that is
   expected.
3. Tests: `cli/tests/test_equip_sheet.py` with the `FakeSheets` / `MockTransport` fakes: first run,
   unchanged set writes nothing, one changed slot writes one row, `lv` 1 skipped, failed batch.
   `test_profile.py`: check order.

### UI (read-only)
4. `EQUIP_COMPARE_TAB` in `ui/src/config/sheets.ts`, a read-only `TabSpec` for `EquipCompare` with
   the headers above. The page does not read `EquipState` (the per-Nikke list stays in the sheet);
   the exceptions list is a third small formula block or tab if wanted, decided when the page is
   tuned.
5. Page `ui/src/pages/Equip.vue` at `/journal/equip`, nav order Anomaly, Gear, Equip, Level, Raid
   (`router/nav.ts`, `router/index.ts`, `nav.test.ts`). Store and read logic in
   `services/equip/`. Shows the compare table and an exceptions-only list (off-manufacturer T9,
   non-manufacturer T9, low tier). Layout is tuned after the data exists.
6. Mock: tab and rows in `services/mock/fixtures.ts`.

## Manual sheet steps (real sheet, before release)

1. Journal sheet: add tab `EquipLog` with the headers above, exact. (An early `EquipLog` in the gacha sheet is not read and can be deleted.)
2. Journal sheet: add a `NikkeDatabase` mirror tab (`A1` = `IMPORTRANGE` of the gacha `NikkeDatabase`,
   click "Allow access"), then `EquipState` and `EquipCompare` with the formulas.
3. Do it on the copy first and check the formula against a few NIKKEs.

## Tests and docs

- Tests as listed under CLI and UI (pure row logic and the store).
- Docs: `cli/CLAUDE.md` (`EquipLog` is the second writer not keyed on column A, like `RosterLog`),
  `../CLAUDE.md` if the contract wording changes, `docs/state/cli-watch.md` (step, `EquipLog`), `docs/state/ui-pages.md` and
  `ui-navigation.md` (page, route), `docs/sheet-formulas.md` (`EquipState`).
- Release is web-only (`ui/CLAUDE.md`); the CLI step ships when the homeserver pulls `develop`.
  Merge only when the owner has made the manual sheet steps.

## Open

- The `corp` enum for equipment is assumed, not confirmed.
- Settled: `name_codes` has no limit up to 172; one call per run. Real data: T10 always `corp` 0; T9 `corp` 0-4 and 7, and tier 0 pieces also `corp` 0, so `0` means none or empty and the enum matches `CORPS`.
- Is every T10 an evolved T9? If a T10 can drop directly, `equipped` can exceed `haul`; that shows as
  negative `unused`, which the page should explain.
