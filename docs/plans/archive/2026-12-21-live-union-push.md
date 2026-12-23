# Keep Edelweiss's live season fresh

## Why

Edelweiss opens hard mode mocks once a live season has bosses, and those come from the season file
shiniri pushes. Today the union fetch (`fetch_union` in `sync_union`) runs inside `clears`, which
`check_once` runs only after it writes the day's profile row. That row waits for dailies at 100/100,
or for the 02:59 last check. After the row is written, every later check that game day returns
`already written`. So the live season is fetched at most once per game day, and only after dailies.
When normal mode clears at noon, Edelweiss has no fresh bosses or hits until then, and gets nothing
new for the rest of the hard mode day.

## Decisions

- `watch` fetches the live season every hourly check, in the Edelweiss step of `_check`, next to
  `fetch_guild_members` and before `edelweiss.push`. It calls `fetch_union(..., live_only=True)`. It
  runs only when `edelweiss.json` is configured, the same rule the roster fetch follows. `sync_union`
  and its daily gate stay as they are: the sheet still wants locked seasons only.
- `/union` on the Telegram poller also pushes to Edelweiss right after its live fetch, when
  configured. The digest reply stays the same, plus one line saying the push result.
- Ingest is idempotent, so the hourly push and a `/union` push landing close together is harmless.
  The sha256 state in `state.json` `edelweiss` is shared by both callers.
- No Edelweiss change. Its ADR 0001 (shiniri is the only fetcher) holds.

## Tickets

- `2026-12-21-live-union-push/01-hourly-live-fetch.md`
- `2026-12-21-live-union-push/02-union-command-push.md`
