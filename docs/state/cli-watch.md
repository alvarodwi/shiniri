# CLI watch

## Purpose

`shiniri-cli watch` is the unattended loop on the owner's homeserver. It checks at once, then at
every :59 WIB, and logs one result per check. A check refreshes reference files, writes the daily
`Profile` row, and appends clears, union seasons and gacha-sheet databases (`cli-watch-sheets.md`). With
Edelweiss configured, a light raid sync can run at the 10-minute ticks between checks (`cli-edelweiss.md`).
It never creates tabs or edits rows (see `../../CLAUDE.md`).

## Public surface

- Entry: `run` in `cli/src/shiniri_cli/cli.py` (script `shiniri-cli`, `cli/pyproject.toml`). The
  argument `watch` installs a SIGTERM handler that raises `KeyboardInterrupt`, then calls
  `loop.watch(Store(root))`. Any other argument opens the interactive shell (`main`).
- `watch` in `cli/src/shiniri_cli/watch/loop.py`. Loop, `log` and `stopped` line. Takes `sleep`, `clock`
  and `once` for tests.
- `_check` (`watch/loop.py`), one pass, a function per group of steps (`_outpost_step`, `_daily_step`,
  `_gacha_step`, `_edelweiss_step`): `check_outpost`, `refresh_reference`, then the Sheets and Blablalink clients, then `check_once`,
  then the gacha-sheet steps, then the Edelweiss step (live season fetch, union roster, push), then
  the content PR.
- `check_once`: the daily guard, fetch, `build_row`, write, then the clears hook.
- Daily row: `build_row`, `PROFILE_HEADERS`, `PROFILE_TAB`, `FORM` (all `watch/profile.py`).
- Day and time: `game_day`, `unix_game_day`, `wib_timestamp`, `WIB`, `RESET` (`gametime.py`), `is_last_check`
  (`watch/profile.py`), `next_tick` (`watch/loop.py`).
- Sheet steps: `sync_clears`, `sync_union`, `sync_nikke_database`, `sync_roster_log`, `sync_equip_log` and
  `sync_costume_database` (each returns a log line), see `cli-watch-sheets.md`.
- Edelweiss step (live season, roster, push) and `_raid_sync`: see `cli-edelweiss.md`.
- Reference files: `sync_reference` (`blablalink/fetch.py`) and `fetch_roledata` (`blablalink/roledata.py`), called by
  `refresh_reference`.
- Run scripts: `cli/start.sh` and `cli/stop.sh`.
- Content PR (`watch/content_pr.py`, last step of `_check`): runs only from 20:00 WIB to the end of the game day (`in_window`; the game's maintenance ends 19:00 UTC+9 and blablalink lags it), off without `config/content.json` (`deploy_key` path, optional
  `repo`). Once per game day (`state.json` `content` = day done, `content_try` = `day|n`, 2 tries, so one retry an
  hour later): `banners.update` + `news.update`, then `publish_all` (`content/publish.py`) into a git worktree
  `data/content-worktree` on `chore/content-<day>` (from `origin/develop`, or the branch if it exists), commit only
  `ui/public/**`, push, then `gh pr create` (or the open PR's URL) via `gh` on the server; Telegram sends the PR URL, or the compare link when `gh` is missing or fails. A PR opens only for a new NIKKE banner in the published `banners.json` (`fresh`, keyed on `resourceId`) whose `NikkeDatabase` row exists (`missing_rows`, by `resourceId`; the gacha sheet is passed in by `_check`, none skips the check). Costumes of every type never open a PR and are never published to the site's `banners.json` (`publish_banners` keeps `nikke` entries only): they only nudge roledata (`stale_ids`), and their art rides the next PR. A row still missing is `NotReady`: nothing pushed, the day not done, not a try, one log line each check; after 24h (`state.json` `content_wait`, `content_wait_told`) one Telegram message names what is missing. Then the art is fetched in two calls of `assets.main_async` (needs `cwebp`): `si` + `mi` + `full`, whose failure blocks the PR, then `boss` (new boss images and `bosses.json`, from a community site), whose failure only logs `content: boss art failed` and the PR goes on (`test_failed_boss_art_only_logs_and_the_pr_goes_on`). News alone or no change pushes nothing, marks the day done and logs `content: nothing new`; the data stays in `data/` and rides the next PR. Art failed or was skipped: a failed try (retry an hour later, the last try notifies). Fresh while a `chore/content-*` PR is still open (`open_content_pr`, `gh pr list`; skipped when `gh` fails): nothing pushed, day marked done, one Telegram message per PR URL (`state.json` `content_blocked`). A failure is one log line; never touches `develop`/`main`.
- Outpost alert (`check_outpost`, `outpost_message` in `watch/outpost.py`), first step of every check, day and
  night, and only when Telegram is configured. It makes its own `GetUserDailyContentsProgress` call,
  because `check_once` stops fetching once the day is written. From `outpost_battle_storage_fullness`
  0.8 (`OUTPOST_ALERT`) it sends one message every check until claimed: `Outpost 83% full, about 2h 20m
  left. Claim it.`, or `Outpost is full. Claim it.` at 1. The time left is measured from the rise since
  the last reading (`state.json` `outpost`, `{at, fullness}`), never from an assumed fill time; it is
  left out when there is no reading within 2 hours or fullness has not risen. One log line: `outpost: 83%`, with
  ` · reminded` or ` · send failed`, or `outpost: <reason>`. A failure never stops the check.
- Telegram (`watch/telegram.py`, `union/digest.py`): config from `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` or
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

- One check order, every hour: `check_outpost` (needs no reference file); `refresh_reference`; the `Anomaly`
  reminder; `check_once` (daily row, then clears and union only after the day is written); then
  `NikkeDatabase`, `RosterLog`, `EquipLog`, `CostumeDatabase`; then the Edelweiss step; then the content PR. Profile,
  clears and union all read the reference files, so refresh comes first. `tests/watch/test_loop.py`
  (`test_check_joins_clears_and_union`, `test_check_logs_roster_after_nikke_database`).
- A check never kills the loop. `watch` catches `Exception` per check and logs
  `check failed: <Type>: <msg>`. Each sheet step catches its own errors and returns a log line.
  `tests/watch/test_loop.py` (`test_watch_logs_missing_config_and_keeps_going`).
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
- Cookies never reach the CDN or the news host: `refresh_reference` uses its own `httpx.AsyncClient()`.
- Config files are re-read every check (`cookie.txt`, `sheets.json`, `service-account.json`), so a
  fixed config or refreshed cookie needs no restart.
- Every write goes through `write_row` / `write_rows` (`cli/src/shiniri_cli/sheets/writer.py`, see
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
- Without `gacha_spreadsheet_id` the check logs four `no gacha_spreadsheet_id` lines and skips
  `NikkeDatabase`, `RosterLog`, `EquipLog` and `CostumeDatabase`.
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
- Extra log lines: `fetching N/total` every 50 clears, one `sync:` line per check, `(stage_list
  missing)`, and a `wrote` or `held` line per tab.
- Stopping does not wait for a running check: checks are short and re-runnable, and the day guard stops
  a second `Profile` row.

## Known gaps

- The `/union` HTML (`union/digest.py`) is built from stored-season query results and has no mode toggle or
  snapshot time. It has not been checked against a live-season response; no live fixtures exist yet.
- The `Anomaly` reminder assumes column A holds the WIB calendar date; it is not verified against the sheet.
