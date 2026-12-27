# Tab reader: one way to read a tab, one way to walk its rows

Status: ready-for-agent
Branch: `feat/tab-reader` (from `develop`)
Modules: sheet-writer, ui-stats, ui-recap, ui-outpost, ui-modes, ui-gacha-balances, ui-journal,
ui-database, ui-costumes-banners
ADR: `docs/decisions/0025-reads-go-by-header-name-unformatted.md`

## Why

The UI reads sheet tabs four ways: the stats loader (`services/stats/loader.ts`, columnar, by
header name, unformatted), `readTab` (`services/overcore/overcore.ts:131`, positional, exact
header check), raw `api.getValues` in nine places (some formatted), and hand-rolled
`head.indexOf(col)` lookups on positional rows. Profile is read both columnar and positional, so
the range-keyed read cache holds it twice. "Newest non-blank Profile value" exists three times
(`modes.ts` `latest`, `outpost.ts` `readLatest`, `recap/period.ts` `snapshots`).

On top of the loader, four row walkers cope differently with ragged columns (Sheets trims each
column at its last non-empty cell): `recap/period.ts` `datedRows`, `stats/pullFacts.ts` `dated`,
`stats/exchangeFacts.ts` `dated`, and the `Math.max(...lengths)` zips in `clears.ts`,
`costumeFacts.ts`, `spendingFacts.ts`. `const text = (cell) => String(cell ?? '').trim()` is copied
into seven fact files. About 15 tests hand-roll their own `cols()`/`table()` fixture builder.

No live bug: `pullFacts.dated(..., 'nikke')` stops at the last `nikke` cell, but `arrivals` drops
blank-`nikke` rows anyway. The risk is the next caller.

## Decisions

1. One spec, one branch, two steps; each step's commits ship on their own.
2. The read result stays `Columns` (by tab, then by header name). Fact `compute(cols, …)` is
   unchanged; ADR 0008's "only the declared columns are read" holds.
3. The reader pads every column of a tab to the tab's longest column. Callers never see ragged
   columns.
4. Reads are `UNFORMATTED_VALUE` only. Dates come through `cellGameDay` / `cellToIsoDate`.
5. Reads check only that the requested headers exist (by name). The exact header check stays on
   writes (`tabWriter`). See ADR 0025.
6. The reader takes `api`; callers pick `cachedSheetsApi` or live `sheetsApi`. `tabWriter`'s own
   reads (next empty row, target empty) stay in the writer.
7. Home: `ui/src/services/sheets/tabReader.ts`, next to `tabWriter.ts`. `readTab` leaves
   `overcore.ts`; `services/stats/loader.ts` goes.
8. Positional parsers move to the row view and read cells by name. Each moves in the same commit
   as its read call.
9. A read can mark a column optional: a missing header reads as blank. Only `priceUsd`
   (Costume database) uses it.
10. Metadata blocks (`outpost.ts` `readBlock`) stay outside the reader: a hand-laid block whose
    header row isn't row 1. `levelStore`'s live last-level read moves in, passing `sheetsApi`.
11. The reader is stateless: `readTabs(api, reads) → Columns`. The per-session in-memory copy
    stays only in the stats wrapper (`statsStore.load`), which always uses `cachedSheetsApi`. Live
    callers never touch an in-memory copy.
12. Row view, over one padded tab:
    - `rowsOf(table)`: every row as `{ row, cell(col), text(col), num(col), day }`. `row` is the
      sheet row number; `text` trims, blank is `''`; `num` follows `period.ts` (blank or NaN →
      null); `day` is the game day of `date`, or null.
    - `datedRows(table)`: rows with a `day`, sorted by day then row.
    - `latest(rows, col)`: the newest row's non-blank value of `col`, or null.
    The Report's `num` (`report/engine.ts:20`) parses answer text and is out of scope.
13. One test helper, `ui/src/services/sheets/testTables.ts`: `table({ date: [...], pulls: [...] })`
    builds one tab's `Columns` (ragged input allowed, so tests also prove the padding). Test files
    switch only when their module moves.

## Step 1: padding and the row view

1. Create `services/sheets/tabReader.ts` with `readTabs(api, reads)`, moved from
   `services/stats/loader.ts`: same by-name header lookup and per-column unformatted reads, plus
   the padding (3) and the optional-column flag (9). The in-memory map moves into
   `stores/statsStore.ts` (11); `report/engine.ts`'s `createLoader` type import follows.
2. Add `rowsOf`, `datedRows`, `latest` (12) and `testTables.ts` (13), with tests: padding, blank
   and NaN cells, unparseable dates, ordering ties, optional column missing.
3. Replace `period.datedRows`, `pullFacts.dated`, `exchangeFacts.dated`, the three `Math.max` zips
   and the seven `text` helpers. Move each file's tests to `testTables` as it changes.
4. Gate: `npm run test`, `npm run typecheck`, Facts / Recap / Gacha Recap / Heatmap / Report in
   mock mode unchanged.

## Step 2: move every reader onto `readTabs`

One commit per line. Each parser switches to the row view and its tests to `testTables`.

| Reader | Today | Notes |
| --- | --- | --- |
| `modes.ts` `readModes` / `buildModes` | `readTab` Mold + Profile | `latest()` → shared `latest` |
| `stores/moldsStore.ts` (`hqShardsOf`, `towerShardsOf`) | `readTab` Mold + Profile | |
| `outpost.ts` `readLatest` | `readTab` Profile | `readBlock` stays (10) |
| `mileage.ts` (`mileageBalance`, `stockBalance`) | `readTab` ×4 | |
| `overcore.ts` (`readOvercore` / copy starts) | `readTab` AllPulls + RosterLog | live `api` stays live; then delete `readTab` |
| `recap/period.ts` `snapshots` | already columnar | ~~use shared `latest`~~ kept: it takes each day's last whole row, not the newest non-blank cell per column, so `latest` would change answers |
| `stores/soloRaidStore.ts` (`toRecords`, `nextSeason`, `pastBosses`) | raw `A:G`, **formatted** | live read; Rush's "Mon YYYY" branch in `rush.ts` `recordMonth` goes |
| `stores/levelStore.ts` (`lastLevel`, `levelHistory`) | raw `A:B` | live (`sheetsApi`); `lastLevel` returns the date itself, so no sheet row is needed |
| `stores/spendingStore.ts` (`toHistory`) | raw `A1:G` + `checkHeaders` | |
| `nikkeDatabase.ts` (`toNikkes`) | raw + `checkHeaders` | `rules.ts` `missingFromPool` already columnar |
| `costumeDatabase.ts` (`toCostumes`) | raw + `checkHeaders`, `priceUsd` by `findIndex` | `priceUsd` optional (9) |
| `equipCompare.ts` (`toEquipRows`) | raw + `checkHeaders` | |
| `unionView.ts` `readRows` | raw + `checkHeaders` | |

Then: `grep -rn "getValues(" ui/src` outside `services/google`, `services/mock`, `stores/authStore`,
`tabWriter.ts`, `tabReader.ts` and `outpost.ts` `readBlock` returns nothing.

Gate per commit: tests, typecheck, the page in mock mode. Before merge, check Raid Rush, Level,
Spending and the databases against the real sheet once: the mock ignores the render option
(`mockSheetsApi.ts:60`), so the formatted → unformatted switch is only proven on the real sheet.

## Not in scope

- The Report's string `num` (architecture review #3).
- The CLI: reads aren't part of the sheet contract.
- No sheet change, no header change, no manual sheet step.

## Docs (by `/sync-state` once merged)

- `docs/state/sheet-writer.md` gains the reader: `readTabs`, padding, row view, optional columns,
  the Metadata exception.
- `docs/state/ui-stats.md` points its loader section there; keeps the in-memory copy.
- `docs/state/ui-read-cache.md` keeps "the in-memory copy sits above the IndexedDB cache".
