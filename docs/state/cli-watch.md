# CLI watch

## Purpose

`shiniri-cli watch` is the unattended loop on the owner's homeserver. It checks at once, then at
every :59 WIB, and logs one result per check. With Edelweiss configured, a light
raid sync runs between checks: every 10 minutes on a live season's hard mode day, once at 03:09 on its
other days. A check refreshes reference files, writes the daily
`Profile` row, and appends clears, union seasons and gacha-sheet databases. It never creates tabs or
edits rows (see `../../CLAUDE.md`).

## Public surface

- Entry: `run` in `cli/src/shiniri_cli/cli.py` (script `shiniri-cli`, `cli/pyproject.toml`). The
  argument `watch` installs a SIGTERM handler that raises `KeyboardInterrupt`, then calls
  `profile.watch(Store(root))`. Any other argument opens the interactive shell (`main`).
- `watch` in `cli/src/shiniri_cli/profile.py`. Loop, `log` and `stopped` line. Takes `sleep`, `clock`
  and `once` for tests.
- `_check`, one pass: `check_outpost`, `refresh_reference`, then the Sheets and Blablalink clients, then `check_once`,
  then the gacha-sheet steps, then the Edelweiss step (live season fetch, union roster, push), then
  the content PR.
- `check_once`: the daily guard, fetch, `build_row`, write, then the clears hook.
- Daily row: `build_row`, `PROFILE_HEADERS`, `PROFILE_TAB`, `FORM` (all `profile.py`).
- Day and time: `game_day`, `is_last_check`, `next_tick`, `wib_timestamp`, `WIB`, `RESET`.
- Sheet steps (each returns a log line):
  - `sync_clears` in `clear_sheet.py`: `Campaign` and `Tower`.
  - `sync_union` in `union_sheet.py`: `UnionRaid`, `UnionRoster` and `UnionSeason`.
  - `sync_nikke_database` in `nikke_sheet.py`: `NikkeDatabase`.
  - `sync_roster_log` in `roster_sheet.py`: `RosterLog`.
  - `sync_equip_log` in `equip_sheet.py`: `EquipLog`, right after `RosterLog`.
  - `sync_costume_database` in `costume_sheet.py`: `CostumeDatabase`, with `releaseDate` from the news
    archive (`news.py`, see `cli-shell.md`).
- Reference files: `sync_reference` (`fetch.py`) and `fetch_roledata` (`roledata.py`), called by
  `refresh_reference`.
- Run scripts: `cli/start.sh` and `cli/stop.sh`.
- Content PR (`content_pr.py`, last step of `_check`): runs only from 20:00 WIB to the end of the game day (`in_window`; the game's maintenance ends 19:00 UTC+9 and blablalink lags it), off without `config/content.json` (`deploy_key` path, optional
  `repo`). Once per game day (`state.json` `content` = day done, `content_try` = `day|n`, 2 tries, so one retry an
  hour later): `banners.update` + `news.update`, then `publish_all` (`content.py`) into a git worktree
  `data/content-worktree` on `chore/content-<day>` (from `origin/develop`, or the branch if it exists), commit only
  `ui/public/**`, push, then `gh pr create` (or the open PR's URL) via `gh` on the server; Telegram sends the PR URL, or the compare link when `gh` is missing or fails. A PR opens only for a new NIKKE banner in the published `banners.json` (`fresh`, keyed on `resourceId`) whose `NikkeDatabase` row exists (`missing_rows`, by `resourceId`; the gacha sheet is passed in by `_check`, none skips the check). Costumes of every type never open a PR and are never published to the site's `banners.json` (`publish_banners` keeps `nikke` entries only): they only nudge roledata (`stale_ids`), and their art rides the next PR. A row still missing is `NotReady`: nothing pushed, the day not done, not a try, one log line each check; after 24h (`state.json` `content_wait`, `content_wait_told`) one Telegram message names what is missing. Then the art is fetched in two calls of `assets.main_async` (needs `cwebp`): `si` + `mi` + `full`, whose failure blocks the PR, then `boss` (new boss images and `bosses.json`, from a community site), whose failure only logs `content: boss art failed` and the PR goes on (`test_failed_boss_art_only_logs_and_the_pr_goes_on`). News alone or no change pushes nothing, marks the day done and logs `content: nothing new`; the data stays in `data/` and rides the next PR. Art failed or was skipped: a failed try (retry an hour later, the last try notifies). Fresh while a `chore/content-*` PR is still open (`open_content_pr`, `gh pr list`; skipped when `gh` fails): nothing pushed, day marked done, one Telegram message per PR URL (`state.json` `content_blocked`). A failure is one log line; never touches `develop`/`main`.
- Outpost alert (`check_outpost`, `outpost_message` in `profile.py`), first step of every check, day and
  night, and only when Telegram is configured. It makes its own `GetUserDailyContentsProgress` call,
  because `check_once` stops fetching once the day is written. From `outpost_battle_storage_fullness`
  0.8 (`OUTPOST_ALERT`) it sends one message every check until claimed: `Outpost 83% full, about 2h 20m
  left. Claim it.`, or `Outpost is full. Claim it.` at 1. The time left is measured from the rise since
  the last reading (`state.json` `outpost`, `{at, fullness}`), never from an assumed fill time; it is
  left out when there is no reading within 2 hours or fullness has not risen. One log line: `outpost: 83%`, with
  ` · reminded` or ` · send failed`, or `outpost: <reason>`. A failure never stops the check.
- Edelweiss push (`edelweiss.py`, after the gacha-sheet steps, every check, not tied to the daily row):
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
  `edelweiss: up to date`, `edelweiss: 401 on 1000046`, or both joined by ` · `. Errors log only their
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
- Raid sync (`_raid_sync`, `raid_sync_due` in `profile.py`), at :09, :19, :29, :39 and :49 WIB, only when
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
- Union roster (`fetch_guild_members` in `union.py`), right before the Edelweiss push and only when its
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
- Telegram (`telegram.py`, `union_digest.py`): config from `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` or
  `config/telegram.json` (`bot_token`, `chat_id`); without it everything is off and silent. A failed Bot
  API call raises `TelegramError` (`sendMessage: HTTP 429`, `getUpdates: ConnectError`), never the
  httpx error, whose text quotes the URL and so the bot token; every log line and `/union failed:`
  reply carries only that text. `remind`
  runs each check and sends "Anomaly not logged" when the `Anomaly` tab has no row for the game day,
  at the 21:59, 22:59 and 23:59 WIB ticks only (`should_remind`). `watch` also starts a daemon thread
  long-polling for `/union` from the allowed chat id only; it fetches the live season (live endpoints, see `cli-shell.md`), then,
  when Edelweiss is configured, runs `edelweiss.push` on its own `httpx.Client()` (even with no live
  season, so reference-file changes go out), and sends `render` (one offline HTML file) as a document,
  or `no union raid running right now`, followed by the push line (`edelweiss: ...`; a bad
  `edelweiss.json` is `edelweiss: <ErrorType>`). The push shares `state.json` `edelweiss` hashes with
  the hourly push and the raid sync; Edelweiss's ingest is idempotent, so two landing close together is harmless.
  Commands queued while `watch` was down are skipped at startup. A failed live fetch replies with the
  error and logs it, with no push; nothing is raised.

## Invariants and rules

- One check order, every hour: `check_outpost` (needs no reference file); `refresh_reference`; `check_once` (daily row, then clears and union
  only after the day is written); then `NikkeDatabase`, `RosterLog`, `CostumeDatabase`. Profile,
  clears and union all read the reference files, so refresh comes first. `test_profile.py`
  (`test_check_joins_clears_and_union`, `test_check_logs_roster_after_nikke_database`).
- A check never kills the loop. `watch` catches `Exception` per check and logs
  `check failed: <Type>: <msg>`. Each sheet step catches its own errors and returns a log line.
  `test_cli.py` (`test_watch_logs_missing_config_and_keeps_going`).
- Ctrl+C and SIGTERM both log `stopped` and return. `test_watch_stops_cleanly_on_interrupt`.
- The game day starts at 03:00 WIB. All times use the fixed `WIB` offset, never the machine zone.
  `test_game_day_rolls_at_3am_wib`.
- Daily row timing: written when `daily_mission_received_points >= 100`, or at the 02:59 check
  regardless, with `dailyDone` false. `test_last_check_writes_unfinished_day`.
- Daily guard `data/daily.json` holds `{day, written, progress?}`. Once `written` is true the rest of
  that day's checks return `already written` and run no sheet step except the gacha-sheet ones. A
  missing, corrupt or old-day file is a fresh day. `test_corrupt_guard_is_a_fresh_day`.
- `write` goes through `write_row` with `unless_last_a=day`, so a day the sheet already has is
  marked written and not duplicated. `test_duplicate_marks_written`. A write failure leaves the guard
  unset, so the next hour retries. `test_write_failure_is_logged_and_retried_next_hour`.
- A rejected cookie (`AuthError` in `check_once` or `check_outpost`, both through `_tell_cookie`) sends one Telegram message per game day (`telegram.notify`; `cookie_told` in `data/daily.json`, which resets with the day). A failed or unconfigured send is not recorded, so the next hour retries. Once the day is written the text says outpost alerts are down instead of the row being lost. `test_rejected_cookie_notifies_once_per_day`, `test_outpost_shares_the_daily_cookie_notice`.
- Clears and union errors are a log suffix and never undo the profile row (`_run_clears`).
  `test_clears_error_keeps_profile_result`.
- Held rows: `Campaign`, `Tower` and `UnionRaid` hold new rows with an unknown NIKKE or stage
  rather than write a fallback name. The log shows `+N (held M)`.
- `RosterLog` appends only when a NIKKE's copy count differs from its last logged row.
- `EquipLog` (journal sheet, next to `Gear`; names are read from the gacha `NikkeDatabase`) appends a raw row (`headTier, headCorp, armTier, armCorp, torsoTier, torsoCorp, legTier, legCorp`) when a NIKKE's equipped set differs from its last row. It reuses `GetUserCharacters` for the list of every owned NIKKE, lv 1 included and sends one `GetUserCharacterDetails` call for all of them (172 codes work in one call, no batching). The sheet formulas resolve manufacturers; `corp` is a raw number (`ADR 0011`).
  `CostumeDatabase` writes nothing when the roster call fails, because `owned` can never be
  corrected afterwards.
- The news archive is updated only when there is a costume to append (an empty archive means the full
  download, a few minutes). If that fails, or any article fails, the rows are still written with a blank
  `releaseDate` and the log says `no release dates: ...`. `test_costume_sheet.py`.
- Cookies never reach the CDN or the news host: `refresh_reference` uses its own `httpx.AsyncClient()`.
- Config files are re-read every check (`cookie.txt`, `sheets.json`, `service-account.json`), so a
  fixed config or refreshed cookie needs no restart.
- Every write goes through `write_row` / `write_rows` (`cli/src/shiniri_cli/sheets.py`, see
  `sheet-writer.md`).

## Owns

- `cli/data/` (gitignored): `daily.json` (guard), `state.json` (last sync marks, content PR state, `edelweiss` push hashes, last `outpost` reading), `watch.pid`,
  `logs/watch-<stamp>.log` (newest 5 kept, `watch.log` links the latest), `raw/json/` reference and
  clear files, `union/` seasons and `guild_members.json` (union roster, for Edelweiss).
- `cli/config/` (gitignored): `cookie.txt`, `sheets.json` (`spreadsheet_id`, optional
  `gacha_spreadsheet_id`), `service-account.json`. Optional `content.json` (`deploy_key`, `repo`; turns the content PR on; `gh` on the server opens the PR), optional `edelweiss.json` (`url`, `token`; turns the Edelweiss push on, read each check), optional `telegram.json` (`bot_token`, `chat_id`), read once at `watch` start for the poller and each check for the reminder and the outpost alert. Tracked: `config/sources.json` (reference file
  paths on the CDN).
- Deployment: the homeserver sparse-clones `cli/` and tracks `develop` (see `cli/CLAUDE.md`).

## Gotchas

- `start.sh` runs `.venv/bin/shiniri-cli` directly, not `uv run`, so the saved PID is the Python
  process and SIGTERM reaches it. `stop.sh` waits 10 s, then tells you to `kill -9`.
- Without `gacha_spreadsheet_id` the check logs three `no gacha_spreadsheet_id` lines and skips
  `NikkeDatabase`, `RosterLog` and `CostumeDatabase`.
- Clears and union run only in the check that writes (or finds) the day's profile row. While the daily
  is under 100 points, no check runs them, so Campaign and Tower stay behind until the daily is done
  or the 02:59 check.
- `store.mark` stamps machine local time, but `needs_full_refresh` compares that stamp's date with
  the WIB game day. The homeserver's zone is WIB, so they agree; on any other zone the full
  roledata refresh would run on the wrong day boundary.
- Without `force`, `fetch_roledata` also refetches `stale_ids`: a NIKKE whose running or upcoming costume entry (any `type`: gacha, pass or login, in `data/banners.json`; its end is compared with the game day) names a costume its stored roledata lacks (the calendar leads the CDN, so the daily refresh can land first).
- `fetch_roledata` marks `roledata` even when some files failed. Missing files retry as missing on
  the next check; a permanent failure does not force a full re-download each hour. A forced run only rewrites files whose
  content differs, and the log line reports `new N · changed M`.
- The `Profile` row keeps 47 cells even when an id is missing (the cell is `""`). Ids the game adds
  later are ignored. The timestamp cell is written with a leading `'` to stay text.
- `watch` runs every step with blocking `asyncio.run` calls, one after another. A slow step delays
  the rest of the check, but the next check still lands on :59. A check that runs past a raid sync tick
  skips it: the next tick is worked out from the time after the check.
- Holds differ by tab. `Campaign` and `Tower` hold the whole tab when any new row has an unknown
  NIKKE or an empty `stageName`, to keep clear order. `UnionRaid` and `UnionRoster` hold per season.
  `Profile` is never held. Held rows are written on a later check once the names resolve
  (`clear_sheet.py`, `union_sheet.py`).
- `Campaign` and `Tower` write `date` as a WIB timestamp text (`'YYYY-MM-DD HH:MM:SS`, `clear_sheet.py`),
  not the in-game day. This is intended and an exception to `decisions/0004-sheet-names-one-cutover.md`.
- A union season is written once, after `locked()` (its end plus an hour). A season missing from
  `raid_list` has no end time and is never written. `UnionRoster` `source` is `api` when the season file
  has `members`, else `hits` with blank level and synchro level.
- `UnionSeason` has one row per season (`season_rows`). `startDate` and `endDate` are game days.
  `bossesDown` and `hpLeft` cover the bosses of the level reached; on hard level 4 (one endless boss)
  they are blank and `damageDealt` is filled. Unusable level data leaves the progress cells blank.
  A season held from `UnionRaid` still gets its row.
- `NikkeDatabase` is written on every check, not tied to the daily row, so a restarted `watch` fills it
  at once. Rows go in `order`; a missing or non-integer `order` sorts last; the first of a repeated
  `name_code` wins; skipped entries are logged as `entry <index>`.
- `limited` is written `TRUE` for `ABNORMAL`, else `FALSE`. The owner flips seasonal limited NIKKEs by hand.
- `overspec` is `TRUE` when the NIKKE's roledata has `corporation_sub_type` `OVERSPEC`. A new NIKKE
  with no stored roledata is held (`held <names>: no roledata`) and a later check appends it.
- `RosterLog` names come from the sheet's `NikkeDatabase`, because the owner renames collab names there.
  An empty `characters` list is a failure, not "owns nothing". Do not pull gacha between the first check
  of a game day and the day's end, or `DupeTracker` shows a missed log.
- The first run on an empty sheet backfills thousands of clears (about 3,700 Campaign and 5,800 Tower) in
  one request. Later clears that arrive late land at the bottom; rows are never reordered.
- Extra log lines: `fetching N/total` every 50 clears, one `sync:` line per check, `(stage_list
  missing)`, and a `wrote` or `held` line per tab.
- Stopping does not wait for a running check: checks are short and re-runnable, and the day guard stops
  a second `Profile` row.

## Known gaps

- The `/union` HTML (`union_digest.py`) is built from stored-season query results and has no mode toggle or
  snapshot time. It has not been checked against a live-season response; no live fixtures exist yet.
- The Edelweiss push has no size check; a raw file over Edelweiss's 10 MB body limit would fail every
  check and block the seasons after it. Real ingest behaviour is checked only on the homeserver.
- The `Anomaly` reminder assumes column A holds the WIB calendar date; it is not verified against the sheet.
