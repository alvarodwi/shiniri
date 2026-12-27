# CLI dev tools

## Purpose

Scripts in `cli/tools/` that the owner runs by hand on their own machine. They are not part of the
`shiniri_cli` package and `watch` never imports them (`cli/CLAUDE.md`).

## Requirements

### Requirement: Image downloads

`assets.py` SHALL fetch only images that are missing and never delete one.

#### Scenario: File exists

- **WHEN** the target file is already there
- **THEN** it is skipped without a request

#### Scenario: HTML answer

- **WHEN** the site answers 200 with an HTML page
- **THEN** the download counts as a failure

### Requirement: Independent image kinds

A failure in one image kind SHALL NOT stop the others, and any failure SHALL make the exit code 1.

#### Scenario: Bestiary down

- **WHEN** the boss index can't be read
- **THEN** one line names the URL, the other kinds still run, and the exit code is 1

#### Scenario: Missing roledata

- **WHEN** a roledata file is missing for `si`, `mi` or `full`
- **THEN** the tool exits before any request

### Requirement: Boss art

The boss step SHALL take only entries graded `Boss` or `Centurion`, with safe ids.

Boss: only entries graded `Boss` or `Centurion` (`RAID_GRADES`, every Union Raid boss fetched so far)
count; one job per distinct rid. An entry with no name, a `rid`
that is not a dict of strings, or a rid outside `[A-Za-z0-9_]` (it becomes a file name, `SAFE_RID`) is
skipped and reported. A broken or non-list index leaves `bosses.json` untouched.

#### Scenario: Broken index

- **WHEN** the index is broken or not a list
- **THEN** `bosses.json` is left untouched

### Requirement: Name sweep

`names.py` MUST be read-only and report sheet names that `NikkeDatabase` does not have.

#### Scenario: Unknown name

- **WHEN** a data tab holds a name not in `NikkeDatabase`
- **THEN** it is reported with the closest match

#### Scenario: Renamed header

- **WHEN** a needed header is missing
- **THEN** the tool asks for the header text and never guesses

### Requirement: Publishing notes and banners

The publish tools SHALL add to the committed site files and never delete a note or change a stored banner.

#### Scenario: Note already published

- **WHEN** the note's file is there and `--force` is not given
- **THEN** it is kept and `index.json` is rebuilt

#### Scenario: Costume entry

- **WHEN** `data/banners.json` holds a costume
- **THEN** it is not published

### Requirement: CDN URL printer

`cdn.py` SHALL print URLs without a network call.

`cdn.py` with no paths prints usage to stderr and exits 2. It makes no network call and checks no URL.

#### Scenario: No paths

- **WHEN** it runs with no arguments
- **THEN** usage goes to stderr and the exit code is 2

### Requirement: Icon map

`icons.py` SHALL keep a map that only grows, keyed on module and resource id.

#### Scenario: Event over

- **WHEN** an id leaves the calendar
- **THEN** its entry stays

#### Scenario: Calendar down

- **WHEN** the calendar fetch fails
- **THEN** the run raises and writes neither file

## Notes

### Detail: Image downloads

`assets.py` skips files that already exist. Re-downloading changed art is a non-goal: delete the
file by hand, and none is ever deleted (an id that leaves the index keeps its file). It stops at once if
`cwebp` is not on PATH, whatever the kinds. `tests/content/test_assets.py`.

A download counts only when the response has an `image/*` content type: an unknown site file (not a CDN path)
returns HTTP 200 with an HTML page.

Only the small `si` icon is cached for NIKKEs. Currency and item icons are on the CDN
(`icon/{module}/{resource_id}.webp`, `docs/cdn-map.md`) but `assets.py` never fetches them. The 8 site files
are only the 8 currencies of the shiftyspad materials panel.

### Detail: Independent image kinds

Kinds are independent: a failed Nikke list or bestiary index is one line naming the URL and counts as a
failure, but the other kinds still run. Any failure (an image, a list, a bad entry) makes the exit code 1.

The `si`/`mi`/`full` kinds need every roledata file. If any is missing it exits before any request (a
`--only boss` run needs neither roledata nor the Nikke list), and
`tools/` never fetches roledata (`watch` does).

### Detail: Name sweep

`names.py` never writes, not even an `AuditLog` row. It asks for header text it needs when a header
was renamed and never guesses one. Config errors exit with code 1. `tests/tools/test_names.py`.

Duplicate names are reported as `NikkeDatabase: duplicate name X (codes)`. They are fixed by hand
in the sheet, because `watch` keys on `nameCode` and never re-appends a renamed row.

The closest-match fallback tries a longest-prefix match (`name + " "`) before `difflib`, so a collab
full name suggests the base name. Tabs missing from the sheet are skipped.

### Detail: Publishing notes and banners

`publish_news.py` and `publish_banners.py` are thin wrappers over `shiniri_cli/content/publish.py` (also used by `watch`'s
content PR); the notes below describe what that code does.

`publish_news.py` (run after the shell's `news`): writes `ui/public/news/<contentId>.md` for each stored patch note
and developer note not there yet (`--force` rewrites) and always rebuilds `index.json`
(`{id, title, kind: patch|dev, date, published}`, newest first). `date` is `news.update_date` or
`news.dev_note_month`. Both notes of one update date are published. It never deletes, so a note the game
later pulls stays. Committed to git like the images; a note shows on the site after the next web release.
`tests/tools/test_publish_news.py`.

`publish_banners.py` (run after the shell's `banners`): merges the `nikke` entries of `data/banners.json` (costumes stay there) into
`ui/public/banners.json` (the `merge` of `content/banners.py`, so the committed history, which `data/` never had,
is kept and stored entries never change) without the `source` field, and fails when there is no data file. Committed to git;
the site has it after the next web release. `tests/tools/test_publish_banners.py`.

### Detail: Icon map

`icons.py` never writes to the sheet, not even an `AuditLog` row, and is never imported by `watch`.

`icons.py` walks the whole calendar reply and takes every object that has both a `module` and a `resource_id`
(`name` and `reward_type` when present; `skin_index` is ignored). An entry is the pair (module, resource id):
the same id under two modules is two entries, because the module is part of the path.

The map only grows. A new pair is added, a blank `name` or `reward_type` is filled from a later non-blank one, and
nothing else is ever overwritten or dropped, so an id stays after its event leaves the calendar and a hand edit
of the json survives a rerun. The seed is merged in on every run.

Every entry gets one `HEAD` per run, 8 at a time, and stores `status` and `found`. `found` needs HTTP 200 and an
`image/*` content type, so a 404 and a 200 page are both misses. A request that fails outright is reported and
that entry keeps its earlier `status` and `found` (a new entry has none, and the contact sheet shows it as not checked).

The calendar is fetched first, with `banners.fetch`. If it fails or answers badly the run raises and writes
neither `icons.json` nor `icons.html`, so the seed alone is never written as a fresh map.
`tests/tools/test_icons.py`.

### Public surface

- `cli/tools/assets.py` (a wrapper over `src/shiniri_cli/content/assets.py`, which `watch`'s content PR also calls):
  `uv run python tools/assets.py [--only si|mi|full|boss ...]`, run from `cli/`; `--only` repeats, none = all
  (`KINDS`). Downloads images into `ui/public/img/` and encodes non-WebP ones with `cwebp -q 82 -m 6`, four
  downloads at a time. CDN webp is kept as served (`full` stays 2048×2048). Jobs: `nikke_jobs` (base `si`
  icon per NIKKE, from the CDN Nikke list, saved as `nikke/si/c{rid}.webp`), `skin_jobs` (`si` for
  costume skins, `mi` and `full` for every skin: `skins` yields `(rid, 00)` per NIKKE then each non-hidden
  costume index from roledata; CDN paths in `SKIN_PATHS`, files under `nikke/<kind>/`) and `boss_jobs` (`boss`, from the community
  bestiary index `BESTIARY`; images at `BOSS_IMG`, saved flat as `img/boss/<rid>.webp`). The boss step
  also rewrites `ui/public/bosses.json` (`{name: {element: rid}}`, element keys verbatim = the boss's
  in-game property) on every good index fetch. Currency and other `img/items/` art is hand-managed, never
  fetched.
- `cli/tools/names.py`: read-only sweep of the gacha sheet and the journal sheet (`Campaign`, `Tower`
  and `UnionRaid`, `slot1`..`slot5` only). Reports names in the data tabs that are not in the gacha
  `NikkeDatabase` (the journal's copy is an IMPORTRANGE and never read), and suggests the closest one.
  `COLUMNS` maps each tab to its name columns by header text. With a spreadsheet id argument it sweeps
  only the gacha tabs of that sheet.
- `cli/tools/cdn.py`: prints the CDN URL for each path given, using `cdn_url` from `blablalink/fetch.py`.
- `cli/tools/icons.py`: `uv run python tools/icons.py`, run from `cli/`. Keeps a growing map of the item icons we
  know of in `data/icons.json` and writes `data/icons.html`, a contact sheet (one tile per entry: the CDN image, id,
  module, name, URL) to open from disk. Sources are the banner calendar and a fixed seed of the 22 `im_` currency
  ids. The owner picks icons from the sheet and downloads them by hand, so `img/items/` stays hand-managed.
  `run(root, client)` is the one entry point; `tests/tools/test_icons.py`.

### Owns

`data/icons.json` and `data/icons.html` (git-ignored; the contact sheet is derived and never read back). News goes to `ui/public/news/` and banners to `ui/public/banners.json` (committed), the boss lookup to `ui/public/bosses.json` (committed). Images go to `ui/public/img/` and are committed to git (about 8 KB per NIKKE).

### Gotchas

- Committing the images is deliberate (see `docs/decisions/0007-images-in-git-urls-computed.md`).
- The bestiary spells its index file `beastiary_index.json`; the URL is verbatim.
- The index can list an id the image site doesn't serve (Providence's `xbg002_tddtest` answers with an HTML
  page), so a boss run can exit 1 on every rerun until the site fixes it. `bosses.json` still lists it; the UI
  falls back to the boss's initial.

### Known gaps

- An image changed under the same rid is never refetched (existing files are skipped).
- `icons.py` only sees events while they are on the calendar and is not part of `watch`, so one that starts and
  ends between two manual runs is missed. Mold ids enter the map only if an event rewards them or the owner
  adds one to `icons.json` by hand. Picked icons are downloaded by hand.
