# CLI shell, Store and Union Raid data

## Purpose

The interactive `shiniri-cli` shell on the owner's machine, the `Store` that keeps raw JSON and
derived files under `cli/data/`, and the Union Raid fetch and query code that both the shell and
`watch` use (`cli-watch-sheets/spec.md` covers the sheet writes). Paths are under `cli/src/shiniri_cli/`.

## Requirements

### Requirement: Cookie entry

The `cookie` command MUST take the cookie header only from a hidden prompt.

The `cookie` command takes the header only from a hidden prompt, never inline, so the token never
reaches shell history. `tests/shell/test_commands.py` (`test_cookie_never_taken_inline`).

The cookie is never needed for queries over stored data, only for `fetch` and `live`.

#### Scenario: Inline cookie

- **WHEN** the owner types the header after `cookie`
- **THEN** it is not taken from the line

### Requirement: Command parsing

The shell SHALL run a command from any unique prefix and SHALL keep running after a bad one.

A unique prefix runs a command (`parse_command`); several matches or none is a `QueryError` and
the shell keeps running. `s\d+` is a season shortcut in union mode only. A leading `!` forces a
rebuild of an export. `tests/shell/test_app.py` (`test_completer_resolves_prefixes`, `test_bad_args_keep_running`).

#### Scenario: Ambiguous prefix

- **WHEN** the prefix matches several commands or none
- **THEN** an error is shown and the shell keeps running

### Requirement: Screen clearing

Each entered line SHALL clear the visible screen and echo the prompt and line dimmed.

Each line clears the visible screen and echoes the prompt and line dimmed. The clear is in `main`,
not `App.execute`, so tests that call `execute` are unaffected. An empty Enter leaves the screen.

#### Scenario: Empty Enter

- **WHEN** the owner presses Enter on an empty line
- **THEN** the screen is left as it is

### Requirement: Season files are never degraded

A stored season file SHALL never be replaced by a worse answer, and a final file SHALL never be overwritten.

A season file is final once its `fetched_ts` is more than `FINAL_GRACE` (1 h) after `end_ts`, and
a final file is never overwritten (`is_final`). A download with fewer hits than the stored one is
rejected (`failed: fewer hits than stored`). A failed or "not in guild" answer (code 1303028) never
replaces a file. `tests/union/test_data.py`.

#### Scenario: Fewer hits

- **WHEN** a download has fewer hits than the stored file
- **THEN** it is rejected with `failed: fewer hits than stored`

#### Scenario: Not in guild

- **WHEN** the answer is code 1303028
- **THEN** the stored file is kept

### Requirement: Running season

The running season SHALL be read from the live endpoints and stored only when its id matches the `raid_list` season.

#### Scenario: Mismatch

- **WHEN** the live answer's `manager_info.id` differs from the `raid_list` id
- **THEN** nothing is stored and the result is `failed: live season mismatch`

### Requirement: Fresh union queries

Queries that cover the running season SHALL reload the season files and skip the export cache.

#### Scenario: Ended season

- **WHEN** the owner queries a season that has ended
- **THEN** the cached export is used

#### Scenario: Newer raw files at startup

- **WHEN** a raw season or name file is newer than `union_hits.csv`
- **THEN** the CSV is rebuilt and union exports are wiped

### Requirement: Season roster

A fetched guild roster SHALL count as a season's roster only within `SIZE_TRUST` (7 days) of that season's end.

The guild roster is fetched with each season (`members` key) and used for the season's roster only
while it is within `SIZE_TRUST` (7 days) of the season's end, because the roster is today's.
The newest stored season is never replaced by an older one.

#### Scenario: Old season

- **WHEN** a season ended more than 7 days before the fetch
- **THEN** today's roster is not used for it

### Requirement: Hits and damage

Union queries SHALL read hit fields by level and show damage in full.

Hit fields: on level 4 `current_hp` is the damage dealt, on levels 1-3 it is HP left. `day` is
0-based and shown 1-based. Difficulty other than 1 or 2 stays in the raw file and queries ignore it.

Damage is shown in full with a short form beside it from 1M (`fmt_dmg`, `short_dmg` in
`union/queries.py`). A mode with no hits shows `-`.

#### Scenario: Level 4 hit

- **WHEN** a hit is on level 4
- **THEN** `current_hp` is read as the damage dealt, not HP left

#### Scenario: No hits

- **WHEN** a member has no hits in a mode
- **THEN** the mode shows `-`

### Requirement: CDN failures are loud

CDN URLs SHALL be computed, with no fallback to old hashed URLs.

CDN URLs are computed, with no fallback to old hashed URLs, so a site change fails loudly:
`sync_reference` adds `(site may have changed its URL scheme)` to HTTP errors.

#### Scenario: Scheme changed

- **WHEN** a reference file answers with an HTTP error
- **THEN** the error adds `(site may have changed its URL scheme)`

### Requirement: Banner archive

`banners` SHALL add the calendar's running and upcoming banners and never rewrite a stored entry.

#### Scenario: Rerun

- **WHEN** a stored unit returns in a window that does not overlap the stored one
- **THEN** it is added as its own entry

#### Scenario: Failed fetch

- **WHEN** the calendar can't be read
- **THEN** the command raises and the file is unchanged

### Requirement: News archive

`news` SHALL keep only patch notes and developer's notes, with the raw responses as the source of truth.

#### Scenario: An article fails

- **WHEN** one download fails
- **THEN** no release date CSV is written

### Requirement: Costume release dates

A costume's `releaseDate` SHALL be its first release, and blank when no patch note names it with its NIKKE.

#### Scenario: Later start in the text

- **WHEN** a numbered section naming both states a later start date
- **THEN** that date wins over the title date

## Notes

### Detail: Running season

The running season (`start_ts <= now <= end_ts`) uses other endpoints: `GetUnionRaidLevelInfo` and
`GetUnionRaidData`, body `{guild_id, nikke_area_id, intl_open_id}` (the `game_openid` cookie, read from
the client). They take no season id and answer for the current season, so `manager_info.id` of the level answer (`GetUnionRaidData` has none) must equal
the `raid_list` id (else `failed: live season mismatch`, nothing stored). The stored file keeps the
old shape; `banned_result` and `contents_open_result` are dropped. A live file is overwritten on every
fetch, except when the answer has fewer hits than the stored file (`failed: fewer hits than stored`,
`_fetch_live`): the hourly check and the raid sync push straight to Edelweiss, so one short answer around reset
must not wipe its hits. Ended seasons keep the old per-season endpoints. `/union`
(Telegram) is live-only, so it only uses the new pair.

### Detail: Fresh union queries

Shell union queries over the running season (its `sN`, no season arg, or any all-season query) reload
the season files first and skip the export cache both ways; ended seasons stay cached.
`tests/shell/test_app.py` (`test_live_season_queries_skip_the_export_cache`).

At shell startup `union_hits.csv` is rebuilt, and union exports are wiped, when any raw season
file or `nikke_list_en`, `character_id_map` or `raid_list` is newer than the CSV (`App.__init__`,
`scopes_to_wipe`). `SCOPES` is `("union",)`. `tests/shell/test_app.py` (`test_startup_rebuilds_union_after_background_name_sync`).

`fetch` and `live` wipe union exports. `fetch all` is gone: campaign and tower clears are fetched
by `watch` (`sheets/clear.py`).

### Detail: Banner archive

`banners` (`content/banners.py`) adds the game calendar's new banners to `data/banners.json` (a public GET, no
cookie, its own HTTP client; running and upcoming banners only, never past ones). An entry is `{kind:
nikke|costume, resourceId, name, costume?, start, end, source}` in game days, both ends included (the +4h
of `gameDay`, from the calendar's unix times). Only `character_gacha` items and the `skin_gacha` items that have a `resource_id` and a
`costume_name` are kept, every type (`BoxGachaEvent`, `EventPass`, `SeasonPass`, `LoginEvent`); a costume entry
carries that `type`, older ones have none. Costumes stay in `data/banners.json` only (the `stale_ids` roledata nudge
reads them); the site's copy has none, and a costume opens no content PR. A costume's NIKKE is named from `nikke_list_en`; a banner's from the calendar. An
entry counts as the same banner as a stored one of the same unit and costume with an overlapping window, and
a rerun (a later window) is its own entry. A stored entry is never rewritten. A failed fetch raises and
changes nothing. Run it at least every two weeks. The file also holds the old banners backfilled once from
patch note summaries (`source: summary`, see `docs/decisions/0010-no-patch-note-summaries.md`). `tests/content/test_banners.py`.

### Detail: News archive

`news` keeps only patch notes (title starts `Update on <Month Day>`, or the 2022 `Notice on Server Update
on November 10`) and developer's notes, picked by the list titles (`wanted`). It downloads the ones it
doesn't have (`--force`: all), once across the three labels, 0.3 s apart. Any failed article means no
CSV, because a gap could make a rerun look like a first release. `tests/content/test_news.py`.

Raw responses (by content id) are the source of truth. `data/parsed/news/` is rebuilt from them as
`<update date> <title>.md` and `Developer note - <Month Year>.md`, ` (2)` on a repeat; any other `.md`
there is deleted (`markdown_names`).

### Detail: Costume release dates

`releaseDate` is a costume's first release. The first patch note (by publish time) with the NIKKE's and
the costume's names on one line decides. It must name them together ("Nikke - Costume", "Nikke's
costume, Costume"), else blank. A later start date stated in a numbered section naming them wins over
the title date. Year comes from the publish time. `tests/content/test_news.py`.

### Public surface

- Shell: `main` and `App` in `shell/app.py`; `COMMANDS`, `UNION_COMMANDS`, `GROUPS` and `parse_command` in
  `shell/commands.py`. `cli.py` is only the entry point. Main
  commands: `union`, `sync`, `news`, `banners`, `cookie`, `help`, `quit`. The only group is `union`: alone it enters
  union mode, `union <cmd>` is a one-off, `back` leaves.
- Union mode commands: `fetch`, `live`, `sN` / `season`, `hits`, `missed`, `normal`, `top`, `member`,
  `members`, `growth`, `boss`, `help`, `back` (`union/queries.py`).
- Store: `Store` in `store.py` (`raw_dir`, `parsed_dir`, `exports_dir`, `config_dir`, `load_raw`,
  `save_raw`, `state`, `mark`, `migrate`, `wipe_exports`), plus `atomic_write`, `write_csv` and `Result`, what a union query returns and an export holds.
- Union data: `fetch_union`, `build_union`, `is_final`, `write_union_parsed` in `union/data.py`;
  `UnionData`, `FINAL_GRACE`, `SIZE_TRUST`.
- Reference files: `sync_reference` and `cdn_url` in `blablalink/fetch.py`, paths in `cli/config/sources.json`. `sync` also
  runs `fetch_roledata` on the `watch` rule: a full re-download once per game day (`needs_full_refresh`), else only
  missing files; `!sync` forces the full one. The line counts `new` files and `changed` ones (content differs).
  Known CDN paths are in `docs/cdn-map.md`.
- News: `update`, `release_dates`, `stored_articles`, `stored_costumes`, `write_release_csv` in
  `content/news.py`. No cookie; its own HTTP client.
- Cookie: `parse_cookie`, `save_cookie`, `load_cookie` in `blablalink/fetch.py`.

### Other rules

- Raw reference files are named after the CDN files minus the version (`stage_list`, `tower_list`,
  `nikke_list_en`, `character_id_map`, `raid_list`). `Store.migrate` still renames the older names
  (`OLD_NAMES`).
- `campaign_targets` (`blablalink/fetch.py`) skips stages before the last stored clear in a chapter, because a
  quick-cleared stage has no lineup to fetch. Code `300001` (`AUTH_CODE`) is an auth stop, never
  "uncleared".
- Store files are written through `atomic_write`.

### Owns

`cli/data/` (gitignored): `raw/json/` (reference, `union/` seasons, clears, `roledata/`, `news/`), `parsed/`
(`union_hits.csv`, `news/*.md`), `exports/` (with `costume_release_dates.csv`), `state.json`, `.history` (shell history), plus the files in
`cli-watch/spec.md`. `cli/config/cookie.txt` is shared with the separate `ambil` tool, which refreshes it.

### Gotchas

- The shell has no campaign or tower commands. Parsed campaign CSVs are no longer written.
- Old exports stay on screen until rebuilt, because a changed format does not wipe them.
- `CUBE_PATH` and `FAVORITE_PATH` in `blablalink/fetch.py` have no caller yet. (unconfirmed whether still wanted)
- Whether the browser's daily visit refreshes `game_token` in the `ambil` cookie file is not
  verified. (external repo)

### Known gaps

- No `profile` or investment shell group exists. The plan for them is superseded by `watch`.
  (unconfirmed whether a shell `profile` group is still wanted)
