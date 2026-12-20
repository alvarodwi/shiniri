# Push raw Union Raid files to Edelweiss

## Why

Edelweiss (the union's site, `https://edelweiss.varoa.my.id`) has no data of its own. Its ADR 0001
makes shiniri the only fetcher: `watch` pushes the raw files it already stores, unchanged, and
Edelweiss parses them. Edelweiss's ingest endpoint is live. shiniri has no push code yet.

## Contract (Edelweiss side, fixed)

- `PUT {url}/api/ingest/seasons/{seasonId}` with one file from `data/raw/json/union/{seasonId}.json`,
  as stored.
- `PUT {url}/api/ingest/files/{name}` for `name` in `raid_list`, `character_id_map` and
  `nikke_list_en`, with `data/raw/json/{name}.json`.
- Headers: `Authorization: Bearer {token}` and `Content-Type: application/json`. Bodies stay under
  10 MB.
- `204` is success and `401` means a bad token. A push is idempotent, so pushing a file again is safe.
  A live season is overwritten on each push until it locks.
- The reference files and seasons can go in any order. Reference files first is nicer, because then
  seasons join to names at once.

## Decisions

- One new step in `_check`, after the gacha-sheet steps. It runs every check and is not tied to the
  daily row. It pushes each of those files whose content changed since its last successful push.
- "Changed" means a sha256 of the file bytes, kept in `data/state.json` under `edelweiss`
  (`{"<path>": "<sha256>"}`). A hash is recorded only after a `204`, so a failed push retries on the
  next check.
- This doubles as the backfill. On the first run nothing is recorded, so every stored season goes up,
  oldest first, after the three reference files. There's no separate command.
- Config comes from `EDELWEISS_URL` / `EDELWEISS_INGEST_TOKEN` or `config/edelweiss.json` (`url`,
  `token`), loaded the same way as `telegram.load_config`. Without config the step is off and silent.
- The step never raises. It returns one log line, such as
  `edelweiss: pushed 2 (1000046, raid_list)`, `edelweiss: up to date`, or
  `edelweiss: 401 on 1000046` (stop at the first failure).
- The token never leaves this one request. It isn't logged and isn't sent to any other host.
- The client is its own `httpx.Client()` with no cookies, as with `refresh_reference`.

## Out of scope

- Making the live season fresher. `sync_union` fetches only in the check that writes the day's
  profile row, so Edelweiss's live season updates once per game day. Tracked as an open question below.
- Mocks, accounts and anything else Edelweiss owns.

## Open questions

- Should `watch` fetch the live season every check (`fetch_union(..., live_only=True)`) so Edelweiss
  stays current during a raid? That's one more blablalink call per hour while a season is live.

## Tickets

- `2026-12-20-edelweiss-push/01-push-step.md`
- `2026-12-20-edelweiss-push/02-homeserver-config.md`
