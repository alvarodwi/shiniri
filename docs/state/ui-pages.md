# UI forms: pages, stores and row logic

## Purpose

Each log form in the web app: a page, a Pinia store, and pure row logic that turns the entry into
sheet cells. Routing and the Pulls/Log pages are in `ui-navigation.md`; the writer is in
`sheet-writer.md`. All paths are under `ui/src/`.

## Public surface

One form is `pages/<Name>.vue` + `stores/<name>Store.ts` + `services/<name>/<name>Rows.ts`, with a
test next to each store and rows file. Tabs and headers are in `config/sheets.ts` (`TabSpec`).

| Form | Tab(s) written | Group |
| --- | --- | --- |
| Anomaly (`anomalyStore`) | `Anomaly`, plus `Gear` for gear drops | Journal |
| Gear (`gearStore`) | `Gear`, plus `Furnace` | Journal |
| Level (`levelStore`) | `LevelLog` | Journal |
| Equip (`equipStore`, read-only) | `EquipCompare` (a sheet formula; `services/equip/equipCompare.ts`; haul starts from the hand-filled `EquipBaseline` tab, ADR 0012; zero rows hidden). The page shows unused pieces as a `GearPreview` grid with counts, then worn / haul per manufacturer in a `<details>` block (class × slot grid inside, red where worn exceeds haul); no exceptions list yet | Journal |
| Solo Raid (`soloRaidStore`) | `SoloRaid`, the Solo tab of `Raid` | Journal |
| Event, Ordinary, Molds, Social, Other, Spare Body | `Event`, `Ordinary`, `Mold`, `Social`, `Extra`, `Exchange`, each plus `Overcore` | Gacha (Pulls page) |
| Spending (`spendingStore`) | `Spending` | Gacha |
| Costumes (`costumeStore`) | none, read-only | Gacha |
| Banners (`bannersStore`) | none, read-only | Gacha |

Shared pieces:

- Nikke names: `services/nikke/nikkeDatabase.ts` (`readNikkes`, `filterNikkes`, `attrOptions`, `attrIcon`, `attrLabel`, `nikkeIcon`) and
  `nikkePool.ts` (`ssrPool`), picked with `components/nikke/NikkePicker.vue`. Reads the CLI-written
  `NikkeDatabase` tab and caches nothing. `Nikke.limited` and `Nikke.overspec` are true only for a `TRUE` cell.
- Overcore: `checkOvercores` in `services/overcore/overcore.ts`, used by the six pull stores.
- Limits: `config/limits.ts` (`ANOMALY_RUNS`, `GEAR_MAX_ITEMS`, `LEVEL_STEP`, `LEVEL_MAX_JUMP`,
  `MAX_COPIES`). Overcore lines: `config/overcoreLines.ts`.
- Shared UI: `TapGroup` is every row of tap choices (`icon`, `chip` or `text`; the parent owns the state);
  `SavedStamp` is the line after a save; `CurrencyLabel` and `CurrencyIcon` draw currencies;
  `GlossText` underlines game terms with their `GLOSSARY.md` line (`services/glossary/glossary.ts`
  reads that file at build time with `?raw`, skips everyday words and the app's own sections, marks a
  term once per text). `vite.config.ts` lets the dev server read the repo root for it.
- Gear pieces: `components/gear/GearPicker.vue` (Anomaly drops, every Gear card piece) puts
  `GearPreview.vue` beside manufacturer and class rows, with a slot row below unless the boss fixes it;
  Furnace results lock the manufacturer to the target. `GearPreview` is the inventory tile: the art,
  manufacturer and class `Glyph` badges down its left edge, and with `count` a stack chip (Equip). It
  carries the piece's name as screen-reader text; there is no caption under it.
- Carried-forward values: `.set-once` in `styles/shop.css`, a `<details>` whose summary shows values set
  once (Anomaly `components/anomaly/RunCard.vue`: boss and stage, short boss names in a `TapGroup`).
- Dates: `gameDay` (`utils/gameDay.ts`), `wibTimestamp`, `isEntryDirty` (`utils/dirty.ts`).
- Cell text: `asText` and `cellToIsoDate` in `services/anomaly/anomalyRows.ts`, reused by other forms.

## Invariants and rules

- Every store has the same shape: `status` (`idle|loading|saving|saved|error`), `error`,
  `lastSaved`, `canSave`, `load(api)`, `save(api)`. `api` defaults to the shared `sheetsApi`, so
  tests pass a fake. Tested in each `*Store.test.ts`.
- `save` returns early unless `canSave`. A save is one `writeTabsAtEnd` call, so a form's data tab
  and its `Overcore` or `Gear` rows land together or not at all.
- The form is cleared before the post-save reload, so a failed reload cannot leave the entry to be
  saved twice. The status goes `saved` only if the reload works.
- `load` runs on every visit to a page. It returns early when a save is running, and it must not wipe
  a typed entry.
- Duplicate guards re-read the sheet at save time, because another device may have logged:
  - Anomaly: any row for the game date locks the day (`loggedRows`, `locked`). Rows are always the
    full daily limit (5, or 10 on a double day).
  - Solo Raid: refuses a season already in column A (`isLogged`).
  - Level: `levelSteps` re-derives from the last level, so a stale page cannot log a lower one.
    Rejects a date before the last logged date.
  - Pull forms, Spending and Gear have no duplicate guard: several entries per day are normal.
- Level also keeps `history` (`levelHistory` in `levelRows.ts`: one point per date, the day's highest
  level, unreadable rows skipped), read with the last level from columns A:B and drawn by
  `components/level/LevelChart.vue` when there are two points or more.
- Level writes one row per `LEVEL_STEP` (5) level, never more than `LEVEL_MAX_JUMP` (20) per save.
  Column C carries a per-row formula (`daysElapsed` in `levelRows.ts`), so these rows hold a formula
  the app writes.
- Free text from the user goes through `asText` (leading `'`) so the sheet never parses it as a
  formula or date (`anomalyRows.test.ts`).
- Anomaly gear rows exist only when the run can drop gear (`needsGear`): not Kraken, and dropped (stage
  9 always drops). `toRow` blanks gear otherwise.
- Overcore: from copy 12 (past C7) each copy gets an `Overcore` row. The start copy comes from the sheet's
  `AllPulls` (`copy`) and `RosterLog` tabs, both read-only here. An error cell in `AllPulls`
  (`copy`) throws and aborts the save, so no row is skipped silently. `overcore.test.ts`.
- Spending: a purchase belongs to its WIB calendar day, not the game day. Prices are validated as
  whole rupiah and dollars with up to two decimals (`validIdr`, `validUsd`); separators are rejected so
  `79.000` never lands as 79. The store checks the `Spending` headers when it reads history.
- Spending: choosing a type prefills both prices from the last purchase of that type (`lastPrices`), and
  the owner can overtype them. `Campaign Pass` is no longer a type (`SPENDING_TYPES`); old rows still
  read.
- Solo Raid damage is typed with locale separators; `parseDamage` accepts only whole groups of
  three, and `rankText` keeps two decimals at most, comma or dot.
- Pull stores expose `isDirty` and `discard()` (see `ui-navigation.md`).
- Pools by source (`ssrPool`, from the `overspec` and `limited` columns): Ordinary, Other (Extra) and
  Spare Body Silver Mileage allow overspec, not limited; Social allows neither; Spare Body Gold Mileage
  and Spending allow both. The Pilgrim molds give every non-limited overspec SSR, the other molds none.
  A Union Chip gives only `LIBERATION_UNITS` (`Sin`, `Quency`, `Guilty`, `Nihilister`), by exact name
  (`types/spareBody.ts`). Changing the mold type or source prunes picks outside the new pool
  (`setMoldType`, `setSource`).
- The Mold page picks a family (`MOLD_FAMILIES`) and Normal or Perfect, and `moldType` turns the pair into
  the sheet string; Purple has no Perfect. Yellow Mold is retired: not pickable, but it stays in
  `MOLD_TYPES` and the stats tables so old rows still read.
- Event has two pools. The rate-up one (`pool`) is every SSR, Abnormal (by `manufacturer`) only on a
  collaboration banner. It is also narrowed to the NIKKEs whose banner is live on the entry date
  (`liveOn` in `services/banner/banners.ts`, matched by `resourceId`, from `banners.json`), with a
  Live banner / All Nikke `TapGroup` (`showAll`, shown only while a live banner narrows the pool; a live Abnormal unit outside a collab banner narrows nothing). The picked rate-up always stays in the
  pool. A date with no banner, or no `banners.json`, leaves the pool whole. With exactly one live
  banner `autofill` picks the rate-up, unless one was picked by hand; `autoName` is that filled-in value
  and does not make the form dirty. A banner type is still picked by hand. The SSR list (`listPool`, `canDrop` in `services/event/eventPool.ts`) is the
  non-limited SSRs, the chosen rate-up, and on `Winter Limited`, `Summer Limited` and
  `Summer Pilgrim Limited` banners the limited units of that season from earlier years, told by the
  `releaseDate` month (December, June to August) and `overspec`. Changing the rate-up, type or date
  prunes picks, by the unit's own flags, so an unloaded database wipes nothing.
- Event, Ordinary and Other take pulls and tix in `components/PullSpend.vue`. `splitPulls` turns them
  into the gems/tix strings the stores already hold: tix first, capped at the total, gems pay the rest,
  so the written rows are unchanged. "All tix" sets tix to the whole count.
- `pulls()` (`services/gacha/pulls.ts`, shared by Event, Ordinary and Other): a blank currency is 0, gems
  must be a multiple of `GEMS_PER_PULL` (300), and under 1 pull is `null`. Molds: `toRow` is `null` when names exceed the
  amount, and a Perfect mold needs names equal to the amount (`moldRows.ts`).
- Spare Body writes one row per copy (1 to `MAX_COPIES`) and only the last row carries the note, as does
  Other. Before save it previews the target's stage now and after (`outcome` in `spareBodyStore`,
  `stageOf` in `overcore.ts`), from `readCopyStarts` read on load, and warns when copies go past C7.
  A failed read only hides the preview; Save re-reads both tabs. Its source icons are coloured, so
  their `TapGroup` options set `color`. Other: Free Pulls is one row with `rateUpName` required and `sourceDetail` blank; Guaranteed SSR
  needs `sourceDetail`, and its `pulls` is typed, never derived from gems.
- Gear: `GEAR_MAX_ITEMS` per save; lowering the count discards the dropped cards, so raising it again does
  not restore them. A Furnace result's manufacturer is forced to the target, and the card is complete
  only if they match, so `Furnace` has no `resultManufacturer` column. No once-a-day lock on Gear.
- Level: `lastLevel` throws when the last cell of column A is not a number, so the page refuses to
  load. A function cell in column A is refused by the writer. The note goes on the last step row only.
- Overcore: `findOvercores` returns nothing when RosterLog has no baseline, or the date is on or before
  it. One remark is built from the worst level and names all the overcores in a save. An overspec adds
  `OVERSPEC_LINE` and does not raise the level. Header errors from the reads name the tab.
- Anomaly: turning Double day off drops the edits made to runs 6 to 10. The sheet link and the
  "fix in the sheet" line are hidden below `sm` on purpose.
- Banners (`pages/Banners.vue`, `/gacha/banners`): two sections, character then costume banners, each the `comingUp` list for its kind (`services/banner/banners.ts`: banners whose `end` is not before today's game day, running first, then by start), as cards with an image, name, dates and `bannerTag` ("live", "starts tomorrow", "starts in N days"). Images: `bannerImage` takes the CostumeDatabase row matching NIKKE name and costume name for a costume banner, else `nikkeIcon(resourceId)`. `bannersStore` loads `banners.json` and the costumes; it never touches the Event lock, and a missing `banners.json` shows the empty line in both sections.
- Costumes: reads `A1:I`; `priceUsd` is found by header name (Free = 0 shows a Free chip, blank or text shows none); `releaseDate` is column H, a date serial or typed text.
  `costumeImage` accepts only `character/mi/<name>.webp`. Cards render 24 at a time.
- The mock sheet is keyed by spreadsheet id (`MOCK_SHEETS`), and a test checks the `SPREADSHEETS` ids
  are distinct. `vite.config.ts` pins test env ids so tests never read `.env.local`.
- `NikkePicker`: a full-row Pick button (beside it, a `pinned` button with that Nikke's portrait) over
  a grid of picked portrait tiles framed in `--pick` brass, each with its own remove button; the pick
  happens in `NikkeSheet`, a bottom sheet with
  a portrait grid, name search and attribute filters (OR within one attribute, AND across; options come
  from the data). The same name can be picked again (badge counts repeats, the tray removes one),
  Enter picks the last hit, `single` picks and closes, and `pinned` is ignored in `single` mode.

## Owns

Nothing persistent. Entry state is in-memory Pinia state. The sheet is the only copy of logged data
(`../../CLAUDE.md`).

## Gotchas

- The Journal tabs and Gacha tabs are in two spreadsheets (`VITE_JOURNAL_SHEET_ID`,
  `VITE_GACHA_SHEET_ID`). Overcore, Event, Ordinary, Mold, Social, Extra, Exchange and Spending are in
  the gacha one; Anomaly, Gear, Level and Solo Raid are in the journal one. A tab in `TabSpec` with
  a wrong id fails the header check.
- `Anomaly` has a headerless column I (the note); its header list ends with `''`.
- `NikkeDatabase` and `CostumeDatabase` are written by the CLI; the UI only reads them. The owner's
  own columns (`priceUsd`) sit right of the checked headers.
- Overcore pain levels are fixed by source (`painLevel`): Social/Extra 1, Ordinary 2, Event 3,
  molds 2 to 5, Exchange 6 or 7.
- `overcore.ts` has a `shortcut:` note: a backdated save uses "last copy + n", which may differ from
  where the sheet formula would place it. The Spare Body preview shares it.
- New forms follow the steps in `../../ui/CLAUDE.md` ("Adding a form"); `services/google` and
  `services/sheets` should not change.

## Known gaps

- Equip shows only rows whose manufacturer, class and slot match the lists in `types/gear.ts`; any
  other row in `EquipCompare` is read but never drawn.
- Anomaly always logs the full daily limit; logging a partial day (1 to the limit runs) was in the first
  spec and was dropped. (unconfirmed whether still wanted)
- The Spending types `Mission Pass, Costume` and `Event Pass, Costume` must be split by hand on the
  sheet; whether that was done on the real sheet is unconfirmed (a test fixture still has one).
