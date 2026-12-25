# 0018 Reads go through a disposable client-side cache, not a database

## Context

The UI is a frontend over Google Sheets. Facts, Stats, Recap, Heatmap and the Gacha pages read many
tabs, and the owner jumps between them. All reads share one service-account token, so they share one
Sheets quota (about 60 read requests a minute). The owner hit `Google rate limit hit` (HTTP 429).
The only cache is the stats loader's in-memory map, empty after every reload.

The owner's data barely changes: the CLI appends one `Profile` row a day, the Anomaly form one row a
day, reference tabs change on patch day (the CLI writes them), and only pulls are logged at random
times, always from the app.

## Decision

- Read-only pages read through a cache in the browser (IndexedDB), keyed by spreadsheet id, range
  and render option, with the app version in the key.
- The sheet stays the only source of truth. The cache is disposable: dropping all of it never loses
  data, and nothing ever reads it to write.
- TTL by tab: 6 hours for reference and CLI/daily tabs, 1 hour for pull tabs. An expired entry
  blocks on a fresh read; there is no background refresh.
- A write from the app drops the cached ranges of the tabs it wrote (and their `AuditLog`). A 429
  with a cached copy serves that copy and says how old it is.
- Reads that decide a write (header check, next empty row, empty-target check, "last level") are
  never cached.
- Cleared on deploy (version in key), on sign-out, and by hand from `/info/data`.

## Consequences

- CLI writes and hand edits show up only after the TTL or a manual refresh. Accepted: the owner
  edits mostly through the app, and the CLI writes on a known daily rhythm.
- A save on one device does not clear another device's cache. Accepted for one owner; the pull
  tabs' 1 hour TTL bounds it.
- The root `CLAUDE.md` rule "never add a server-side copy" still holds, because the cache is
  per-device and disposable.

## Rejected

- **Cloudflare D1 (SQLite) mirror**, rebuilt by the CLI `watch`: a second copy that goes stale
  against hand edits and form saves, plus a sync job to keep honest. It is the thing the owner
  wanted to avoid. Revisit only if this cache and batching do not stop the 429s.
- **Stale-while-revalidate**: spends quota on every page visit to refresh data that rarely changed.
- **Change detection** (peek at `AuditLog` or Drive `modifiedTime`): one more API call per page, and
  `AuditLog` misses hand edits anyway.
- **Backoff and retry on 429**: the stale fallback makes it unnecessary.
