# Fetch the live season every check when Edelweiss is on

Status: done

Spec: `docs/plans/2026-12-21-live-union-push.md`.

## What to build

In `_check` (`profile.py`), inside the `if cfg := edelweiss.load_config(store)` block, fetch the live
season with `fetch_union(store, client, now.timestamp(), live_only=True)` next to
`fetch_guild_members` and before `edelweiss.push`. Use the same `make_client(cookies)` client. A
failure is logged as its own line (`union: ...`) and never stops the push of what is already on disk.

## Acceptance

- [x] With Edelweiss configured, every check fetches the live season, whether or not the profile row
      is written and whether or not dailies are done.
- [x] Without config, no extra fetch runs and nothing extra is logged.
- [x] No live season: the fetch does nothing harmful and the push reports `up to date`.
- [x] A cookie rejection or transport error logs one line; the roster fetch and the push still run.
- [x] `sync_union` and the daily gate are unchanged.
- [x] Test in `tests/` covers a check with the profile row already written still fetching the live
      season.
- [x] `docs/state/cli-watch.md` describes the new fetch.
