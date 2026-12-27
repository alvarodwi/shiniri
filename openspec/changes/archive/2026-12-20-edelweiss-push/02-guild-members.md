# Fetch the union roster every check and push it

Status: done

Blocked by: 01. Edelweiss ticket 11 (`files/guild_members`) must be deployed before it's turned on.

Spec: `docs/plans/2026-12-20-edelweiss-push.md`. Edelweiss ADR 0005.

## What to build

- In `_check`, before the push step, call `GetGuildMembers` through the existing `_members` helper
  (`union.py`) with the union's `guild_id`. Save `data/raw/json/guild_members.json` as blablalink's
  `data` object plus `fetched_ts` (UTC epoch seconds).
- Write the file only when `items` differ from the stored file's `items` in `member_id` or
  `nickname` (a level-up alone is no change; owner's call, 2026-12-20), and only for a usable answer
  (non-empty `items`). `fetched_ts` then marks the last change, and the byte-hash push from 01 works
  unchanged.
- A rejected cookie or failed call returns one log line and never raises. The profile step already
  sends the cookie Telegram alert.
- The push step lists `guild_members` with the reference files: `raid_list`, `character_id_map`,
  `nikke_list_en`, `guild_members`, then seasons.

## Acceptance

- [x] An unchanged roster leaves `guild_members.json` as it was, so nothing is pushed.
- [x] A join, a leave or a nickname change rewrites it with a new `fetched_ts`, and the next push
      sends it.
- [x] An empty or failed answer keeps the previous file and logs `roster: <reason>`.
- [x] Tests use `httpx.MockTransport` and the sample response in the spec's appendix (fake ids).
- [x] `docs/state/cli-watch.md` documents the step and the file.
