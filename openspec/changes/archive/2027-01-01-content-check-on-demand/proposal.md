# Proposal

## Why

On patch day 2026-12-31 the calendar still had no new banner at 21:00 WIB. That check logged `content: nothing new` and marked the game day done, so later checks and a restart never looked again. The patch note had been stored since 2026-12-28 without the owner hearing about it.

## What Changes

- "Nothing new" no longer ends the game day: every check in the window looks again, and so does a restart.
- `/content` in Telegram runs the content check at once, at any hour, even when the day is done or out of tries, and replies with the result.
- A new patch note with no NIKKE banner to carry it sends one Telegram message. It still waits for the NIKKE pull request. Developer's notes stay silent.
- With Edelweiss configured, the content pull request's Telegram message also reminds the owner to sync Edelweiss's images after merging. The push to Edelweiss carries JSON only; its icons are committed copies of shiniri's.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cli-watch`: when the content check runs again, the `/content` command, the pending patch note message, and the Edelweiss image reminder.

## Impact

- `cli/src/shiniri_cli/watch/content_pr.py`, `telegram.py` and `loop.py`, with their tests.
- New `state.json` key for the notes already announced. No new config.
- No manual step on the sheet, and no change to the sheet contract.
- Ships when the homeserver pulls `develop` and restarts `watch`.
