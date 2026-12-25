# shiniri cli

Interactive shell that fetches NIKKE clear history and union raid data from blablalink, plus a
`watch` mode that writes it to the sheet. Python 3.14, managed by uv only (no pip, no hand-made
venv). Sheets access is a service account (`config/service-account.json`, sheet id in
`config/sheets.json`, both gitignored). `watch` runs on the owner's homeserver via `start.sh` /
`stop.sh` and logs to `data/watch.log`. The homeserver checks out only `cli/` (sparse clone) and
tracks `develop`.

The sheet contract and development flow are in `../CLAUDE.md`. Paths here are relative to `cli/`.

## Structure

`src/shiniri_cli/` is grouped by domain, and `tests/` mirrors it. Each folder imports only from the ones above it:

- `cli.py`: the entry point only. `store.py`: local data. `gametime.py`: the game day and WIB.
- `blablalink/`: the site's API and CDN (`fetch.py`, `roledata.py`).
- `union/`: Union Raid data, queries and the HTML digest.
- `content/`: images, banners, news and publishing them to `../ui/public/`.
- `sheets/`: the writer (`writer.py`) and one file per tab, or group of tabs, that `watch` appends to.
- `watch/`: the loop, the Profile row, the outpost alert, Telegram, Edelweiss and the content PR.
- `shell/`: the interactive shell. It imports nothing from `watch/`.

## Specifics

- The writer is `write_rows` in `src/shiniri_cli/sheets/writer.py`, a port of
  `../ui/src/services/sheets/tabWriter.ts`. Each tab writer keys on column A (date, stage id,
  season, `nameCode`). `RosterLog` and `EquipLog` are the exceptions: `RosterLog` keys on `nameCode` plus `copies` (column A is
  always the date), so it appends when a count changes.
- `tools/` holds dev-only scripts run from the owner's machine (`tools/assets.py`, a wrapper over `src/shiniri_cli/content/assets.py`, fills
  `../ui/public/img/` and `../ui/public/bosses.json`, `--only si|mi|full|boss` to pick kinds; `tools/cdn.py` prints CDN URLs for asset paths; `tools/icons.py` keeps a map of item icons from the calendar and a contact sheet to browse them (`data/icons.json`, `data/icons.html`); `tools/publish_banners.py` and `tools/publish_news.py` are wrappers over `src/shiniri_cli/content/publish.py`, which `watch` also uses for its content PR (`watch/content_pr.py`)). They are not part of the `shiniri_cli` package and `watch` never imports
  them.

## Checks

- `uv run ruff format && uv run ruff check && uv run pytest`, run from `cli/`. Ruff is pinned to an exact version,
  so an update never reformats by surprise. Its lint rules are the defaults plus import order (`I`).
  The pre-commit hook runs the same checks when a commit touches `cli/`.
- Sheets and blablalink calls are tested against fakes
  (`tests/conftest.py` `FakeSheets`, `httpx.MockTransport`).
- Pre-merge check for the owner: a `watch` run on the homeserver, or commands in the shell. Real
  API behaviour is only checked there.
