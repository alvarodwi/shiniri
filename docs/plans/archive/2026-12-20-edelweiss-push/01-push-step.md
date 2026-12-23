# Push changed raw files to Edelweiss from watch

Status: done

Spec: `docs/plans/2026-12-20-edelweiss-push.md`.

## What to build

A new module `cli/src/shiniri_cli/edelweiss.py`:

- `load_config(store) -> tuple[str, str] | None`. Returns `(url, token)` from env or
  `config/edelweiss.json`, the way `telegram.load_config` does it.
- `push(store, http, url, token) -> str` (`_check` passes the config, so without it `push` is never called). Lists the files in contract order: `raid_list`, `character_id_map`,
  `nikke_list_en`, then `union/*.json` sorted by season id. It `PUT`s each one whose sha256 differs
  from `state.json` `edelweiss`, records the hash after each `204`, and returns one log line. It stops
  at the first failure and never raises.

Call it from `_check` in `profile.py` after the gacha-sheet steps, with its own `httpx.Client()`.

## Acceptance

- [x] Without config, `push` is never called and nothing is logged.
- [x] The first run pushes everything, reference files first, then seasons in ascending id order.
- [x] A second run with no file changes pushes nothing and logs `edelweiss: up to date`.
- [x] A changed season file (a live season) is pushed again. Unchanged ones aren't.
- [x] A `401` or a network error stops the run, keeps the earlier hashes, and is pushed again on the
      next check.
- [x] The token is not in any log line.
- [x] Tests use `httpx.MockTransport` in a new `tests/test_edelweiss.py`.
- [x] `docs/state/cli-watch.md` documents the step, the `state.json` key and the config file.
