# shiniri cli

Two things around the same blablalink data:

- **`watch`**: runs unattended on a homeserver. Every hour it logs your daily profile, campaign and
  tower clears, union raid seasons and the Nikke and costume databases to the Google Sheets, and it can
  open a pull request with new banners and patch notes.
- **An interactive shell**: fetches union raid history from blablalink, lets you search it, and
  archives the official patch notes and the game calendar's banners.

## Requirements

**[uv](https://docs.astral.sh/uv/) is required.** The project, its Python version
(`.python-version`) and its dependencies (`uv.lock`) are managed by uv only.
There is no `requirements.txt`, so don't use `pip` or a hand-made venv.

```sh
uv sync                 # installs Python 3.14 and the locked dependencies into .venv
uv run shiniri-cli      # starts the shell
uv run shiniri-cli watch  # runs watch in the foreground (the homeserver uses start.sh, below)
uv run ruff format      # formats the code
uv run ruff check       # lints it
uv run pytest           # runs the tests
```

Works the same on Windows, macOS and Linux, in any normal terminal.

Windows only: Git Bash's default terminal (mintty) isn't a Windows console, so the prompt
won't start there. Use PowerShell, cmd or Windows Terminal, or run it through `winpty`.

## Homeserver install

The homeserver needs only `cli/`, so clone the repo sparsely:

```sh
git clone --filter=blob:none --sparse https://github.com/alvarodwi/shiniri
cd shiniri && git sparse-checkout set cli && git checkout develop
cd cli
```

Update later with `git pull` from inside the clone.

## First run

```
> sync            download the reference files (no login needed)
> cookie          paste the Cookie header from blablalink (input is hidden)
> union fetch     download every union raid season not stored yet
```

To get the cookie: open blablalink while logged in, open the browser devtools,
open the Network tab, and copy the `Cookie` request header from any `api.blablalink.com` request.

## Shell

| Command              | What it does                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `union [cmd]`        | union raid (below)                                                                                                                       |
| `sync`               | re-download the CDN reference files                                                                                                      |
| `news [--force]`     | archive the official patch notes and developer's notes, and write `data/exports/costume_release_dates.csv` (`--force` re-downloads them) |
| `banners`            | add the game calendar's new banners to `data/banners.json`                                                                               |
| `cookie`             | save your Cookie header                                                                                                                  |
| `help [group] [cmd]` | list commands, or show a group or one command                                                                                            |
| `quit`               | leave                                                                                                                                    |

`union` alone switches to a `union>` prompt with its own `help`; `back` returns. `union` plus a
command runs it once and stays on main. Any unique prefix works (`u`, `n`, `sy`). Campaign and tower
clears have no shell commands: `watch` fetches them.

### Union raid

```
union> fetch          download seasons not stored yet (run sync first, needs cookie)
union> s46            season recap
union> hits hard hsta every hit on one boss, biggest first
union> member alpha   one member across seasons
```

Others: `live`, `missed`, `normal`, `top`, `members`, `growth`, `boss`. `help union` lists them all
and `help union hits` shows one in detail. Every search prints a table and saves a CSV under
`data/exports/`; running the same search again reuses that file, and a leading `!` rebuilds it
(`!union s46`).

No season means the running one, else the latest stored. A finished season that downloaded cleanly
is never downloaded again or overwritten, and a failed download never replaces a stored file. The
server only answers while you're in the union, so `data/raw/json/union/` is the only copy once you
leave. Back it up.

## Watch

`uv run shiniri-cli watch` keeps running. It checks once when it starts, then at every :59 WIB.
With Edelweiss configured, it also pushes the live union raid every 10 minutes on the hard mode day, and at
03:09 on every day of a live season.
Each check refreshes the reference files, then writes what is new:

- **`Profile`**: one row of daily profile data (47 cells: level, power, currencies, progress,
  synchro, recycle room and more), once all 100 daily mission points are claimed. If the daily isn't
  finished by the last check of the game day (02:59 WIB, before the 03:00 reset), the row is written
  anyway with `dailyDone` FALSE. `data/daily.json` holds today's progress and never goes to the sheet.
- **`Campaign`, `Tower`, `UnionRaid`, `UnionRoster`, `UnionSeason`**: new clears and finished union
  seasons, after the day's `Profile` row.
- **`NikkeDatabase`, `RosterLog`, `EquipLog`, `CostumeDatabase`**: every check. These need
  `gacha_spreadsheet_id`.

Every write also appends an `AuditLog` row in the same request, the same way the
[shiniri web app](../ui/) does. A failed check is logged and retried the next hour, and a check never
stops the loop. What each step holds back, skips or dedupes is in
[`../openspec/specs/cli-watch-sheets/spec.md`](../openspec/specs/cli-watch-sheets/spec.md).

The cookie is read again on every check. `ambil` is a separate tool outside this repo that keeps
`config/cookie.txt` fresh when it runs on the same machine (set its `cookieExportPath` to that file).

Optional, each off until its config file exists:

- **Content PR** (`config/content.json`, `{"deploy_key": "<path to a push key>"}`, plus an optional `"repo": "<owner/name>"`): from 20:00
  WIB, once a new NIKKE banner and its `NikkeDatabase` row exist, `watch` fetches the new art, pushes a
  `chore/content-<day>` branch with the banners and patch notes under `ui/public/`, and opens a pull
  request with `gh`. Until then it looks again every hour. It never touches `develop` or `main`. Needs `cwebp` and `gh` on the server.
- **Telegram** (`config/telegram.json`, `{"bot_token": "...", "chat_id": "..."}`, or the
  `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` variables): the content PR link, a patch note still waiting for its banner, an "Anomaly not logged"
  reminder at 21:59, 22:59 and 23:59 WIB, an hourly message at any hour while outpost storage is 80%
  full or more, a `/union` command that sends the live season as an HTML file, and a `/content` command
  that runs the content PR check at once.

One-time setup:

1. In <https://console.cloud.google.com>, pick or create a project. Then go to _APIs & Services_,
   _Library_, _Google Sheets API_, and click _Enable_.
2. Go to _IAM & Admin_, _Service Accounts_, _Create service account_. Name it (for example
   `shiniri-cli`) and grant no roles. Open it, then go to _Keys_, _Add key_, _Create new key_,
   _JSON_.
3. Save the downloaded file as `config/service-account.json` and run `chmod 600` on it.
4. Share the spreadsheet with the account's `client_email` (from the JSON) as an **Editor**.
5. Write `config/sheets.json`: `{"spreadsheet_id": "<progression sheet id>", "gacha_spreadsheet_id": "<gacha sheet id>"}`.
   The gacha key is optional (without it `watch` logs `NikkeDatabase: no gacha_spreadsheet_id`, and the same for `RosterLog`,
   `EquipLog` and `CostumeDatabase`, and goes on). The service account needs edit access to that sheet too.
6. Use a sheet that already has its tabs, such as a copy of the real one (File > Make a copy). `watch`
   never creates tabs, and it refuses to write when a tab's header row differs from the one it
   expects (the `HEADERS` constants in `src/shiniri_cli/sheets/` and `watch/profile.py`; `AuditLog` is
   `savedAt form ranges rows`).
7. Start it with `./start.sh`, which runs `watch` in the background and refuses to start a second
   copy. Stop it with `./stop.sh`. The log is `data/watch.log`, linked to the newest of the last
   5 session logs in `data/logs/`. After a reboot, run `./start.sh` again.

Test against a copy of the sheet first. Then clear the test rows from `Profile` and `AuditLog`.
Otherwise a test row dated today makes the real run think today is already written.

## Tools (dev machine only)

Scripts in `tools/`, run by hand from `cli/` with `uv run python tools/<name>.py`. They are not part
of the `shiniri_cli` package and `watch` never imports them (its content PR uses the same package
code behind `assets.py`, `publish_banners.py` and `publish_news.py`).

| Script                      | What it does                                                                                                                                                                                                                                                                                     | Writes                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `assets.py`                 | caches small Nikke icons (`si`, default skin) and costume images as webp. Skips files that exist, so delete one to refetch it. Needs `cwebp` on `PATH` (the `webp` package)                                                                                                                      | `../ui/public/img/` (commit it)         |
| `publish_banners.py`        | merges the Nikke banners of `data/banners.json` into the site's copy. Run after the shell's `banners`                                                                                                                                                                                            | `../ui/public/banners.json` (commit it) |
| `publish_news.py [--force]` | writes each stored patch and developer note as Markdown and rebuilds the index. Run after the shell's `news`                                                                                                                                                                                     | `../ui/public/news/` (commit it)        |
| `icons.py`                  | keeps a growing map of item icons from the game calendar and writes a contact sheet to browse them                                                                                                                                                                                               | `data/icons.json`, `data/icons.html`    |
| `names.py [spreadsheet id]` | lists every name in the gacha tabs (`Social`, `Event`, `Ordinary`, `Mold`, `Exchange`, `Extra`) that isn't a `nikke` in `NikkeDatabase`, with the closest known name. Read-only: fix the cells by hand and rerun. Sweeps `gacha_spreadsheet_id`; pass another id to sweep that sheet (e.g. prod) | nothing                                 |
| `cdn.py <path>...`          | prints the CDN URL for each asset path. No network call                                                                                                                                                                                                                                          | nothing                                 |

What else the CDN holds is in [`../docs/cdn-map.md`](../docs/cdn-map.md), and what to run after each
game patch is in [`../docs/new-patch.md`](../docs/new-patch.md). Each tool's rules are in
[`../openspec/specs/cli-tools/spec.md`](../openspec/specs/cli-tools/spec.md).

## Where things live

```
config/sources.json      CDN paths of the reference files (committed)
config/cookie.txt        your cookie (git-ignored)
config/sheets.json       the spreadsheet ids (git-ignored)
config/service-account.json  the Google service account key (git-ignored)
config/content.json      content PR settings, optional (git-ignored)
config/telegram.json     Telegram settings, optional (git-ignored)
data/daily.json          today's daily progress, the guard for the profile row
data/state.json          when each step last ran
data/raw/json/           what the server sent: the source of truth (union/ holds one file per raid season, news/ one per article)
data/parsed/             union_hits.csv, and each news note as Markdown (rebuilt from raw)
data/exports/            one CSV per search
data/banners.json        banners collected from the game calendar
data/icons.json, icons.html  the item icon map and its contact sheet (tools/icons.py)
data/logs/, watch.log    the watch session logs
src/shiniri_cli/         the code: store, queries, fetch, cli, one *_sheet.py per sheet step
tools/                   dev-only scripts (above)
```

`data/` and `config/cookie.txt` hold personal data and are never committed.
