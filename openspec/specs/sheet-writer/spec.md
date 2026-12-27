# Sheet writer and Sheets clients

## Purpose

The only code that writes to the Google Sheets, once in TypeScript (`ui/`) and once in Python
(`cli/`). Both append rows below the last used row of a tab and write the `AuditLog` row in the same
request. Neither ever updates, clears, inserts or deletes existing cells.

## Requirements

### Requirement: Append-only writes

Both writers MUST only append rows, into a range just confirmed empty.

Append-only. Rows go into a range just confirmed empty (`TargetNotEmptyError` and
`Refusing to write: ... is not empty.`). Tested in `tabWriter.test.ts` and `tests/sheets/test_writer.py`.

Next row comes from the last non-empty cell of column A, read at call time, unformatted. Every
row therefore needs a value in column A, and a function cell is refused there.

#### Scenario: Target not empty

- **WHEN** the target range holds a value
- **THEN** nothing is written and the writer raises

### Requirement: Header check before writing

The writer SHALL check that a tab's first row equals the expected headers before any write.

Headers are checked before any write: the first row must equal the `TabSpec` headers after
trimming. Mismatch writes nothing, audit tab included.

#### Scenario: Header mismatch

- **WHEN** a header differs after trimming
- **THEN** nothing is written, the audit tab included

### Requirement: One batch with its audit row

A save SHALL be one `values:batchUpdate` that carries all its data and its `AuditLog` row.

#### Scenario: Write fails

- **WHEN** the batch is refused
- **THEN** neither the data nor the audit row exists

### Requirement: Grid growth

A tab whose grid is too short SHALL gain blank rows at the bottom, with nothing shifted.

A tab whose grid is too short gains blank rows at the bottom first (`ensureRows` /
`ensure_rows`): at least 100 rows (`GROW_MIN` in both), existing last-row format pasted over them,
nothing shifts. Tabs that are long enough send nothing. A missing tab throws.

#### Scenario: Long enough

- **WHEN** the grid already has room
- **THEN** no growth request is sent

### Requirement: Reads by header name

UI reads SHALL find columns by header name and return unformatted cells.

#### Scenario: Column moved

- **WHEN** the owner adds or reorders columns
- **THEN** the read still returns the named columns

#### Scenario: Header missing

- **WHEN** a required header is not in the tab
- **THEN** the read throws `Tab X has no header "y".`

### Requirement: Rate limits and expired tokens

The UI SHALL retry once on a 401 and never on a 429; the CLI SHALL wait out a 429.

UI API client: a 401 gets exactly one fresh-token retry; a 429 becomes a plain rate-limit
message and is not retried. CLI: a 429 is waited out (a fixed 60 s, the per-minute quota) and retried, 4 attempts in
all, with an injectable sleep (`tests/sheets/test_writer.py`). See `docs/decisions/0002-ui-does-not-retry-rate-limits.md`.

#### Scenario: UI rate limited

- **WHEN** the Sheets API answers 429 to the web app
- **THEN** a plain rate-limit message is shown with no retry

#### Scenario: CLI rate limited

- **WHEN** the API answers 429 to the CLI
- **THEN** it waits 60 s and retries, 4 attempts in all

### Requirement: Token Worker

The Worker SHALL hand out a Sheets token only to a request with a valid Access JWT.

Token Worker: `ui/src/worker.ts` (`verifyAccessJwt`, `mintToken`, tested in `worker.test.ts`) serves
`GET /api/token`, configured by `ui/wrangler.jsonc`. It checks the Access JWT (RS256, `aud`, issuer,
`exp`) and answers 403 on any failure, then mints a `spreadsheets` token from the service account
key and answers 502 if that fails. Why: `docs/decisions/0009-service-account-behind-access.md`.

#### Scenario: Bad JWT

- **WHEN** the signature, `aud`, issuer or `exp` check fails
- **THEN** the answer is 403

#### Scenario: Minting fails

- **WHEN** the JWT is good but the token can't be minted
- **THEN** the answer is 502

## Notes

### Detail: One batch with its audit row

One `values:batchUpdate` carries all data and the audit row, so the audit row exists only if the
write landed. UI guards for every tab run before the batch.

UI writes one spreadsheet per call: all targets share one `spreadsheetId`, no tab repeats, and the
spreadsheet needs an audit tab in `SPREADSHEETS`.

Audit row cells: `savedAt` (WIB timestamp), `form`, `ranges`, `rows`. Timestamp and ranges are
stored as text with a leading `'`.

### Detail: Reads by header name

Reads go by header name and are unformatted (ADR 0025): `readTabs` reads each tab's header row,
then only the named columns, batched per spreadsheet. A missing header throws `Tab X has no header
"y".` unless the column is in `optional` (read as blank; `priceUsd` uses it). Every column of a
tab comes back padded to the tab's longest, so trailing blanks are `''`. Extra or reordered
columns never break a read. The one exception is Outpost's Metadata blocks (`readBlock` in
`ui/src/services/outpost/outpost.ts`), which are hand-laid blocks, not logged tabs.

### Public surface

UI:

- `writeTabsAtEnd` in `ui/src/services/sheets/tabWriter.ts`. One call writes every target tab of one
  spreadsheet plus its audit row. Returns `{ updatedRanges }` for the data tabs only.
- Reads the writer and its guards need: `readColumnA`, `readRows`, `nextEmptyRow`, `checkHeaders`,
  `columnLetter` (same file). Errors: `HeaderMismatchError`, `TargetNotEmptyError`.
- Every other UI read goes through `readTabs(api, reads, read?)` in
  `ui/src/services/sheets/tabReader.ts` (tests: `tabReader.test.ts`). A `TabRead` names a tab and the
  columns wanted; the result is `Columns` (tab name → column name → cells). Row view over one table:
  `rowsOf`, `datedRows` (by game day, then sheet order), `latest`, `text`, `num`. Test helpers in
  `testTables.ts`: `table('date pulls', rows)` and `readFake` for range-keyed fake APIs.
- `SheetsApi` (`getValues`, `batchGetValues` (optional on an implementation; the proxy always forwards it), `batchUpdateValues`, `ensureRows`) and `createSheetsApi` in
  `ui/src/services/google/sheetsApi.ts`. The app's instance is `sheetsApi` in
  `ui/src/stores/authStore.ts`. After a successful `batchUpdateValues` it drops the read cache's
  entries for every tab written, AuditLog included (`ui-read-cache/spec.md`).
- Sign-in: `ui/src/services/google/auth.ts` fetches `/api/token` (403 shows "Session expired,
  reload.") and caches the token. Sign-out goes to `/cdn-cgi/access/logout`.
- Mock: `createMockSheetsApi` in `ui/src/services/mock/mockSheetsApi.ts`, data in
  `ui/src/services/mock/fixtures.ts`.
- Tab and spreadsheet config: `ui/src/config/sheets.ts` (`TabSpec`, `SPREADSHEETS`, `AUDIT_HEADERS`).

CLI:

- `write_rows` and `write_row` in `cli/src/shiniri_cli/sheets/writer.py`. `write_row` is `write_rows` with
  one row. Returns the written range, or `None` when skipped by `unless_last_a`.
- `SheetsApi` protocol (`get_values`, `batch_update`, `ensure_rows`), `HttpSheets`,
  `service_account_token`, `column_a`, `int_ids`, `serial_to_iso`, `SheetsError` (same file).

### Other rules

- The caller picks `cachedSheetsApi` or live `sheetsApi`. `readTabs` holds no state; the stats
  store passes `memoRanges()` for its in-memory copy, so a live read is never served from memory.

### Owns

- Env: `VITE_JOURNAL_SHEET_ID`, `VITE_GACHA_SHEET_ID` (`ui/.env.example`). Worker: secret
  `SERVICE_ACCOUNT_KEY`, vars `TEAM_DOMAIN` and `POLICY_AUD` in `wrangler.jsonc` (empty refuses every
  request), `DEV=1` in `.dev.vars` (skips Access on localhost only; `ui/.dev.vars.example`).
- Local dev with the token flow: `bun run build` once, then `bun run dev:full` (wrangler on :8788 plus Vite,
  which proxies `/api`). `dev.host` in `wrangler.jsonc` must stay `localhost`: without it wrangler
  takes the Worker's `request.url` hostname from `routes`, the DEV bypass fails and `/api/token` returns 403.
- The `AuditLog` tab of each spreadsheet and its headers (`AUDIT_HEADERS`, `AUDIT_HEADERS` in
  `sheets/writer.py`).
- Browser `sessionStorage` key `shiniri.token` (access token from `/api/token`, about 1h).
- CLI service-account file, read by `service_account_token`.
- Mock mode: `bun run dev:mock` only. `vite.config.ts` throws on `build` in mock mode and `__MOCK__` is
  a literal `false` in every build.

### Gotchas

- The sheet's own display name is the `name` in `SPREADSHEETS` (`Journal`, `Gacha`). The mock
  fixtures key audit rows by it.
- Writes use `USER_ENTERED`, so text that must stay text (timestamps, `'Tab'!A1` ranges) is written
  with a leading `'`.
- The CLI writer never skips by itself: callers pass `unless_last_a` (`watch/profile.py`) or filter rows
  against `int_ids` / `logged_copies` first (`sheets/nikke.py`, `sheets/clear.py`, `sheets/roster.py`).
  The UI writer has no skip at all (`docs/decisions/0014-ui-writer-does-not-dedupe.md`); the Anomaly store locks a game day instead.
- The two writers are ports of each other. Change one, change the other in the same branch
  (`docs/decisions/0003-two-ports-one-repo.md`).
- `ensureRows` inserts after the last grid row (`inheritFromBefore` unless the grid is empty) and
  pastes the last row's format over the new rows to keep borders. Growth is
  `max(shortfall, GROW_MIN)`. A tab with no `gridProperties` is not a tab; a missing `sheetId` is 0.
  The CLI reads grid metadata once per `HttpSheets` instance (`HttpSheets._grid`), so a tab
  added by hand mid-run is not seen until the next instance (each `watch` check makes a new one). Why: `docs/decisions/0001-audit-row-in-the-same-batch.md`.
- Tab and header names are the renamed ones (`Anomaly`, `Gear`, `LevelLog`, `SoloRaid`, `Furnace`,
  `Mold`, `Exchange`, CLI `UnionRaid`/`UnionRoster`/`UnionSeason`). Old names survive only as code identifiers
  (`moldsStore`). `ui/src/config/sheets.test.ts` pins every `TabSpec`, so a header
  rename updates it. The live sheet still has legacy values the code no longer writes: old `AllPulls`
  source values (`Molds`, `SpareBody`, `Other`, matched by the owner's `SWITCH` formula) and old
  `AuditLog` `form`/`ranges` rows. Why: `docs/decisions/0004-sheet-names-one-cutover.md`.
- Releases: Cloudflare deploys `main` as one Worker with static assets (not classic Pages). The live
  origin is `shiniri.varoa.my.id`, a Worker Custom Domain declared in `ui/wrangler.jsonc` (`README.md`). Hash
  history means no redirect rules. The CLI ships by the homeserver pulling `develop`
  (`CONTRIBUTING.md`, `ui/CLAUDE.md`).

### Known gaps

- The Worker fetches the Access certs on every token request and checks no `nbf`/`iat`. It fails
  closed. Cache the certs if latency matters (`ui/src/worker.ts`).
- A write from another device between the empty check and the batch can overwrite rows (and one
  audit row). Accepted for one person. The code comments say to move to `values.append` if that
  changes (`tabWriter.ts`, `sheets/writer.py`).
