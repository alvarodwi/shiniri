# UI read cache

Purpose: a disposable per-device IndexedDB cache under the read-only pages, so jumping between pages
does not hit the shared Sheets read quota. The sheet stays the only source of truth. Why and what was
rejected: `docs/decisions/0018-disposable-client-read-cache.md`.

## Public surface

- `createReadCache(inner, store, version, now)` in `ui/src/services/google/readCache.ts` (tests:
  `readCache.test.ts`). Returns `api` (a `SheetsApi` decorator), `dropTabs`, `tabs`, `clear` and
  `staleReadAt`. `memoryStore` (mock mode, tests, no IndexedDB) and `idbStore` implement `CacheStore`.
- The app's instances live in `ui/src/stores/authStore.ts`: `readCache` and `cachedSheetsApi`
  (`readCache.api`). Read-only stores and pages default to `cachedSheetsApi`; forms and writers keep `sheetsApi`.
- TTL by tab: `ttlOf` in `ui/src/config/readTtl.ts` (6 h reference and daily tabs, 1 h pull tabs, unknown tabs 1 h).
- `/info/data`: `ui/src/pages/DataPage.vue`, one row per cached tab with tier, age, expiry and Refresh; Refresh all.
- `App.vue` shows "from cache, N h old" while `staleReadAt` is set, and clears it on navigation.

## Invariants & rules

- Key: app version, spreadsheet id, render option, range. A new version misses; old-version keys are
  deleted on first use.
- Each range is checked on its own; only missing or expired ranges go out, in one `batchGetValues`.
  An expired entry blocks on a fresh read, with no background refresh.
- On a 429 an expired copy is served only if every missing range has one; otherwise the error is thrown.
  A failed read is never stored. Store errors count as a miss, never a failed read.
- Never cached: anything a writer reads (`tabWriter` reads, form "last level"/"last row" reads,
  `ensureRows`) and the Log page. Those use `sheetsApi` (`tabWriter.test.ts` checks the live read).
- Invalidation is in the `sheetsApi` proxy: after a successful `batchUpdateValues`, every cached range
  of a tab in `updatedRanges` (AuditLog included) is dropped (`authStore.test.ts`).
- Sign-out clears everything (`authStore.signOut`, async).
- The stats store's in-memory copy (`memoRanges`) sits above this cache and lasts one visit to a Stats page, so a save or a Refresh shows on the next visit
  (`ui-stats.md`).

## Known gaps

- Several `getValues` on one spreadsheet in a page still go out separately on a cold cache.
- Another device's saves, CLI writes and hand edits show up after the TTL or a manual refresh.
