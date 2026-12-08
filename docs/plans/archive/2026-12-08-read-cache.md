# Read cache: stop hitting the Google rate limit

Status: ready-for-agent

Branch: `feat/read-cache`, cut from `develop`. UI only. Read-only on the sheet: no contract change, no
CLI change, no manual sheet step, nothing for the real sheet before release. Decision and rejected
options: `docs/decisions/0018-disposable-client-read-cache.md`.

## Problem Statement

Jumping between Stats and Gacha sub pages ends in `Google rate limit hit. Wait a minute and try
again.` Every read shares one service-account quota (about 60 read requests a minute), the only cache
is in memory for the session, and the data barely changes between visits.

## Solution

1. Make sure reads actually batch (a likely bug, see step 1).
2. Put a disposable IndexedDB read cache under the read-only pages, with a TTL per tab.
3. Serve the stale copy on a 429.
4. Add `/info/data`: what is cached, how old, refresh.

## Steps

### 1. Audit and batch the read paths (do first)

- `ui/src/stores/authStore.ts` exports a `sheetsApi` proxy with `getValues`, `batchUpdateValues` and
  `ensureRows` only. It forwards no `batchGetValues`, so the stats loader (`loader.ts` `readAll`)
  always takes its one-request-per-range fallback in production. Forward `batchGetValues` (when the
  active impl has it) and check the effect on a Facts load: header rows in one request, columns in
  one.
- List every page's reads for: `/stats` (report engine), `/stats/random`, `/stats/recap`,
  `/stats/heatmap`, `/gacha/pulls`, `/gacha/spending`, `/gacha/costumes`, `/gacha/banners`,
  `/info/database`, and the side-effect reads after a pull save. Write the count of requests per
  page load in the PR. Route a page through `batchGetValues` where several `getValues` go to the same
  spreadsheet and it is a small change; leave the rest.

### 2. The cache

- A decorator over `SheetsApi` in `ui/src/services/google/readCache.ts`: `getValues` and
  `batchGetValues` check IndexedDB first, per range, and batch only the missing ranges in one
  request. Key: spreadsheet id + range + render option + app version (build-time constant).
- Storage: raw IndexedDB behind a tiny get/set/delete/list wrapper, no new dependency. An
  in-memory fake for mock mode (`__MOCK__`) and for tests, as `mockSheetsApi` does for the API.
- Each entry stores the data, `readAt` and the tab name parsed from the range.
- TTL by tab, one table in `ui/src/config/` (the reference list is a constant, unknown tabs default to 1 hour):
  - **6 hours**: `NikkeDatabase`, `CostumeDatabase`, `RosterLog`, `Metadata`, `Profile`, `Anomaly`,
    `Special`, `Gear`, `EquipCompare`, `LevelLog`, `SoloRaid`, `Campaign`, `Tower`, `UnionRaid`,
    `UnionRoster`, `UnionSeason`, `Furnace`, news and banner reads if they go through Sheets.
  - **1 hour**: `Social`, `Event`, `Ordinary`, `Mold`, `Exchange`, `Extra`, `Spending`, `AllPulls`,
    `AcquisitionLog`, `DupeTracker`, `Overcore`.
- An expired or missing entry blocks on a fresh read. No background refresh.
- On `SheetsApiError` 429: if an expired copy exists, return it and mark the read as stale (age
  available to the caller); with no copy, throw the same error as today. A failed read is never stored.
- Opt-in: read-only pages and the stats loader take the cached API; everything else keeps the plain
  one. **Never cached**: `tabWriter` reads (`readColumnA`, `readRows`, `checkEmpty`, header checks),
  the form "last level"/"last row" reads, `ensureRows`, and the Log page (`/info/log`, it reads
  `AuditLog` to show what just happened).
- Invalidation lives in the one shared `sheetsApi` proxy (`authStore.ts`), not in each store: after a
  successful `batchUpdateValues`, drop every cached range whose tab appears in `updatedRanges`.
  The `AuditLog` row is in that same call, so it drops too. All 24 writer callers get it for free.
- Flush everything: on sign-out (`authStore.signOut`), and by the version in the key on deploy (old
  keys are deleted lazily on first open). Another `spreadsheetId` never matches the real sheet's keys.
- The loader's in-memory map stays; it dedupes within a page load, the cache is below it.

### 3. `/info/data`

- New route `/info/data` and an Info tab "Data" beside Database (follow how `/info/database` is wired
  in `router/index.ts` and the nav).
- One row per cached tab: tab name, tier (6 h or 1 h), read how long ago, expires in how long, and a
  per-tab refresh. "Refresh all" clears everything on this device. Empty state when nothing is cached.
- No cache info on any other page, except one small "from cache, N h old" line where a read came
  back stale because of a 429.
- Visual: same notes, pencil marks and stickers as the other Info pages; no new look.

## Tests

- readCache: hit, miss, expiry per tier, batch only the missing ranges, 429 with and without a stale
  copy, failed read not stored, version change misses, per-tab drop, clear all.
- Proxy: a write drops the written tabs and `AuditLog` and leaves other tabs.
- Writer reads are not cached: `tabWriter` run twice against a cache holding an old copy still reads
  the live rows.
- `authStore`: sign-out clears the cache; `sheetsApi` forwards `batchGetValues`.
- `/info/data` page: lists, per-tab refresh, refresh all, empty state.

## Out of Scope

- D1 or any server-side copy.
- Background refresh / stale-while-revalidate.
- Cross-device invalidation.
- Backoff or retry on 429.
- Caching anything the writer reads.
- Any change to the sheet, the CLI or the writers' behaviour.

## Docs to update when it ships (`/sync-state`)

- New state doc `docs/state/ui-read-cache.md`; list it in the root `CLAUDE.md` state index.
- `sheet-writer.md` (proxy drops cache on write), `ui-navigation.md` (the Data route and tab),
  `ui-stats.md` (loader sits above the cache).
