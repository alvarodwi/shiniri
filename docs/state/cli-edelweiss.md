# CLI Edelweiss push

## Purpose

`watch` feeds Edelweiss, the union's site, with the raw Union Raid files it stores. shiniri is the only
fetcher; Edelweiss parses the files. Everything here is off and silent without the Edelweiss config.
`cli-watch.md` covers the loop, `cli-shell.md` the union fetch itself.

## Public surface

- Edelweiss push (`watch/edelweiss.py`, after the gacha-sheet steps, every check, not tied to the daily row):
  config from `EDELWEISS_URL` / `EDELWEISS_INGEST_TOKEN` or `config/edelweiss.json` (`url`, `token`);
  without it `push` is never called and nothing is logged. `push` sends the raw files unchanged, in
  contract order: `raid_list`, `character_id_map`, `nikke_list_en`, `guild_members`
  (`PUT {url}/api/ingest/files/{name}`),
  then every `union/{seasonId}.json` by ascending id (`PUT {url}/api/ingest/seasons/{seasonId}`), with
  `Authorization: Bearer {token}` on its own `httpx.Client()` (no cookies, no other host). A file goes up
  only when its sha256 differs from `state.json` `edelweiss` (`{"raid_list.json": "<sha256>",
  "union/1000046.json": ...}`, keyed by path under `data/raw/json/`). A hash is saved after each `204`,
  so the first run is the backfill and a failure retries next check. It stops at the first non-204 or
  network error and never raises. One log line: `edelweiss: pushed 2 (1000046, raid_list)`,
  `edelweiss: up to date`, `edelweiss: 401 on 1000046`, or both joined by a spaced `·`. Errors log only their
  type name, so the token never reaches the log.
- Live season fetch (`fetch_union(..., live_only=True)`), first in the Edelweiss step and only when its
  config is on: every check, whether or not the profile row is written or dailies are done, so
  Edelweiss gets fresh bosses and hits at least hourly. It overwrites the running season's
  `union/{seasonId}.json` (see `cli-shell.md`); ended seasons are skipped, and `sync_union` with its
  daily gate is unchanged (the sheet still takes locked seasons only). One log line:
  `union: 47 saved`, `union: 47 failed: <msg>` (including `fewer hits than stored`),
  `union: no live season`, or
  `union: <ErrorType>: <message>` for a rejected cookie, transport error, refusal or disk error. A
  failure never stops the roster fetch or the push.
- Raid sync (`_raid_sync`, `raid_sync_due` in `watch/loop.py`), at :09, :19, :29, :39 and :49 WIB, only when
  the Edelweiss config is on: `fetch_union(..., live_only=True)`, then `edelweiss.push` on its own
  `httpx.Client()`. Nothing else from `_check` runs: no sheet, reference refresh, roster, outpost or
  reminder. `next_tick` gives the next :x9; at :59 `watch` runs `_check` instead. The stored files decide
  whether a tick syncs, so a skipped tick makes no request and logs nothing:
  - no live season in `raid_list`: never;
  - 03:09, every day of a live season: always. It sees hard mode start and the last hits of the day before;
  - any other tick while the stored season's `fetched_ts` is before today's 03:00 reset (or no file is
    stored): the 03:09 sync failed, so it is retried until a fetch is saved;
  - otherwise only on the hard mode day, that is while the stored season's `level_info` has
    difficulty 2 and its hard mode hits, if any, are all from the current game day (a hit's `day` is
    0-based from the season start). The difficulty stays 2 after that day, so the hits end it.

  One log line: `raid sync: union: 47 saved · edelweiss: pushed 1 (1000047)`, or
  `raid sync: <ErrorType>: <message>` when the fetch raises or a stored or config file is unreadable (no push then). The next tick tries again.
  A sync is about 4 blablalink calls, so the hard mode day makes about 576 for the raid instead of 96.
  No rate limit is documented; if blablalink starts refusing, go back to hourly first.

- Union roster (`fetch_guild_members` in `union/data.py`), right before the Edelweiss push and only when its
  config is on (Edelweiss is the only reader). One `GetGuildMembers` call each check, with the
  `guild_id` of the newest stored season file, so no `GetMyGuildInfo` call. It saves
  `data/raw/json/guild_members.json` (blablalink's `data` plus `fetched_ts`) only when `items` differ
  from the stored ones in `member_id` and `nickname` only (a join, a leave or a rename; order, level and
  synchro are ignored), so `fetched_ts` marks the last change and the push's byte hash sends it only
  then. Levels in the file are as of that change. An empty answer, a failed
  call or a rejected cookie keeps the file and logs `roster: <reason>` (`no members`, the API `msg`,
  `cookie rejected`, `no union season stored`, or a transport error's name); otherwise
  `roster: N members, saved|unchanged`. Only a disk error raises; `_check` logs it as one line. The
  `guild_id` follows the newest season file, so after a union switch it lags until the live fetch or
  `sync_union` stores a season of the new union.
- `/union` on Telegram also pushes after its live fetch (`start_poller` in `watch/telegram.py`, see `cli-watch.md`).

## Invariants and rules

- The token goes only to Edelweiss and never into a log line; game cookies never go to Edelweiss.
  `tests/watch/test_edelweiss.py` (`test_network_error_stops_without_raising_or_logging_the_token`).
- A hash is saved only after a `204`, so a failed push is sent again.
  `test_failure_stops_keeps_earlier_hashes_and_retries`.
- A failed live fetch, roster fetch or raid sync is one log line and never stops the loop. `tests/watch/test_loop.py`
  (`test_live_season_failure_is_a_line_and_push_still_runs`, `test_failed_raid_sync_is_one_line_and_the_loop_goes_on`).
- Which ticks sync: `test_raid_sync_due`, `test_failed_0309_sync_is_retried_until_one_lands`,
  `test_raid_sync_is_off_without_edelweiss`.

## Owns

- `cli/config/edelweiss.json` (gitignored; `url`, `token`), read at every check, raid sync and `/union`, or
  `EDELWEISS_URL` / `EDELWEISS_INGEST_TOKEN`.
- `edelweiss` in `cli/data/state.json` (push hashes) and `cli/data/raw/json/guild_members.json`.

## Known gaps

- The Edelweiss push has no size check; a raw file over Edelweiss's 10 MB body limit would fail every
  check and block the seasons after it. Real ingest behaviour is checked only on the homeserver.
- The 10-minute raid sync has not run through a real hard mode day yet. Check `data/watch.log` on the next
  one for a push about every 10 minutes and no refusals.
