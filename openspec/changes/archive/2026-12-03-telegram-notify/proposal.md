# Telegram notify: Anomaly reminder and live union digest

Branch: `feat/telegram-notify` (from `develop`). CLI only; no sheet contract change, no UI.
Do first: the Union Raid normal mode starts 2026-12-04 and hard mode ends about 2026-12-05.

## Goal

1. `watch` messages the owner on Telegram when today's Anomaly is unlogged.
2. A bot command `/union` returns one self-contained HTML file of the live season.

## Non-goals

No new sheet tab or write. No web viewer for the live season (the UI cannot call blablalink and
the sheet only gets locked seasons). No settings UI. No sharing; one allowed chat id.

## Design

- `cli/src/shiniri_cli/telegram.py`: `send_message`, `send_document` (httpx, Bot API `sendMessage` /
  `sendDocument`), `get_updates` (long poll). Config from env or the CLI's existing config file:
  `TELEGRAM_BOT_TOKEN` (a new bot, not ambil's), `TELEGRAM_CHAT_ID`. Missing config turns every
  feature off with one log line; `watch` must keep running.
- Reminder, in `profile.py` `_check` (it already runs at every :59 WIB):
  - Window, in WIB: start at 21:00 (6 h before the 03:00 reset), hourly, quiet hours 00:00-07:00.
    So messages at 21, 22, 23 only.
  - Needs "is today's Anomaly logged": read the `Anomaly` tab's date column for `game_day(now)`
    (read-only; the CLI already has sheet clients). Stop sending once a row exists.
  - Constants `REMIND_FROM`, `QUIET_FROM`, `QUIET_TO` live in `telegram.py` or a `reminder.py`; no
    config.
  - The :59 tick lands before the full hour; check the hour the tick belongs to (21:59 counts as the
    21 slot or define slots as ticks 21:59, 22:59, 23:59 explicitly). Pick one and test it.
- `/union` command: `watch` also long-polls updates in a thread (or between ticks). Ignore any
  `chat.id` other than `TELEGRAM_CHAT_ID`. On `/union`: fetch live (`fetch_union` / the shell's
  `live` path in `union.py`, `union_queries.py`), build the HTML, `sendDocument`.
- HTML builder `union_digest.py`: pure function `render(data) -> str`. One file, inline CSS and JS,
  no network. Sortable member table, a "missed hits" filter, mode (normal/hard) toggle, snapshot
  time in the header. Reuse `union_queries.py` for hits / missed / top so numbers match the shell.

## Steps

1. Tomorrow (Dec 4), before building the HTML: run `union live` a few times through the raid and
   save raw responses under `cli/tests/fixtures/` (strip cookies and ids). Needed because the live
   shape is only known from locked seasons today.
2. `telegram.py` + tests with a fake httpx transport.
3. Reminder rule as a pure function `should_remind(now, logged) -> bool`; tests for 20:59, 21:xx,
   23:xx, 00:xx, logged already, game-day rollover.
4. Wire into `_check`; a failed send logs and never raises.
5. Poller + chat-id allowlist; test that a foreign chat id is ignored.
6. `union_digest.render` + test on the fixtures (valid HTML, contains every member, no external URLs).
7. Docs: `docs/state/cli-watch.md` (reminder, poller, config), `cli-shell.md` if `live` changes.

## Done when

- A fake clock at 21:59 WIB with no Anomaly row sends once; with a row sends nothing.
- `/union` from the owner returns a document; from anyone else returns nothing.
- Bot down or token missing: `watch` still completes its checks.

## Risks

- Long poll and the hourly tick share a process. Keep the poll timeout short or use a thread so a
  tick is never late.
- Raid is tomorrow: if the HTML is not ready, step 1 plus a plain-text `/union` reply is the
  fallback.
