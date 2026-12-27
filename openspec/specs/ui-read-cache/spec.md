# UI read cache

## Purpose

A disposable per-device IndexedDB cache under the read-only pages, so jumping between pages does not hit the shared Sheets read quota. The sheet stays the only source of truth. Why and what was rejected: `docs/decisions/0018-disposable-client-read-cache.md`.

## Requirements

### Requirement: Cache keys

An entry SHALL be keyed on app version, spreadsheet, render option and range.

Key: app version, spreadsheet id, render option, range. A new version misses; old-version keys are
deleted on first use.

#### Scenario: New release

- **WHEN** the app version changes
- **THEN** old entries miss and are deleted

### Requirement: Only what is missing is read

A read SHALL request only missing or expired ranges.

Each range is checked on its own; only missing or expired ranges go out, in one `batchGetValues`.
An expired entry blocks on a fresh read, with no background refresh.

TTL by tab: `ttlOf` in `ui/src/config/readTtl.ts` (6 h reference and daily tabs, 1 h pull tabs, unknown tabs 1 h).

#### Scenario: Expired entry

- **WHEN** a cached range is past its time
- **THEN** the page waits for a fresh read

### Requirement: Stale copies only on a rate limit

An expired copy SHALL be served only on a 429, and only when every missing range has one.

On a 429 an expired copy is served only if every missing range has one; otherwise the error is thrown.
A failed read is never stored. Store errors count as a miss, never a failed read.

`App.vue` shows "from cache, N h old" while `staleReadAt` is set, and clears it on navigation.

#### Scenario: Rate limited with copies

- **WHEN** the API answers 429 and each range has an expired copy
- **THEN** the copies are served and the header says "from cache, N h old"

#### Scenario: Other failure

- **WHEN** a read fails for another reason
- **THEN** the error is thrown and nothing is stored

### Requirement: Writers read live

Anything a writer or the Log page reads MUST NOT come from the cache.

Never cached: anything a writer reads (`tabWriter` reads, form "last level"/"last row" reads,
`ensureRows`) and the Log page. Those use `sheetsApi` (`tabWriter.test.ts` checks the live read).

#### Scenario: Next empty row

- **WHEN** a form saves
- **THEN** column A is read live

### Requirement: A save drops what it touched

A successful write SHALL drop the cached ranges of every tab written, and sign-out SHALL clear everything.

Invalidation is in the `sheetsApi` proxy: after a successful `batchUpdateValues`, every cached range
of a tab in `updatedRanges` (AuditLog included) is dropped (`authStore.test.ts`).

Sign-out clears everything (`authStore.signOut`, async).

#### Scenario: Save then read

- **WHEN** the owner saves an Event entry and opens a page that reads `Event`
- **THEN** the new row shows

## Notes

### Public surface

- `createReadCache(inner, store, version, now)` in `ui/src/services/google/readCache.ts` (tests:
  `readCache.test.ts`). Returns `api` (a `SheetsApi` decorator), `dropTabs`, `tabs`, `clear` and
  `staleReadAt`. `memoryStore` (mock mode, tests, no IndexedDB) and `idbStore` implement `CacheStore`.
- The app's instances live in `ui/src/stores/authStore.ts`: `readCache` and `cachedSheetsApi`
  (`readCache.api`). Read-only stores and pages default to `cachedSheetsApi`; forms and writers keep `sheetsApi`.
- `/info/data`: `ui/src/pages/DataPage.vue`, one row per cached tab with tier, age, expiry and Refresh; Refresh all.

### Other rules

- The stats store's in-memory copy (`memoRanges`) sits above this cache and lasts one visit to a Stats page, so a save or a Refresh shows on the next visit
  (`ui-stats/spec.md`).

### Known gaps

- Several `getValues` on one spreadsheet in a page still go out separately on a cold cache.
- Another device's saves, CLI writes and hand edits show up after the TTL or a manual refresh.
