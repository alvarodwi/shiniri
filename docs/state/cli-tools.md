# CLI dev tools

## Purpose

Scripts in `cli/tools/` that the owner runs by hand on their own machine. They are not part of the
`shiniri_cli` package and `watch` never imports them (`cli/CLAUDE.md`).

## Public surface

- `cli/tools/assets.py` (a wrapper over `src/shiniri_cli/assets.py`, which `watch`'s content PR also calls):
  `uv run python tools/assets.py`, run from `cli/`. Downloads images into
  `ui/public/img/` and encodes them to WebP with `cwebp -q 82 -m 6`, four downloads at a time. Jobs:
  `nikke_jobs` (the small `si` icon per NIKKE) and `costume_jobs` (the `mi` costume image, from roledata).
  Currency and other `img/items/` art is hand-managed, never fetched.
- `cli/tools/names.py`: read-only sweep of the gacha sheet. Reports names in the data tabs that are
  not in `NikkeDatabase`, and suggests the closest one. `COLUMNS` maps each tab to its name columns by
  header text.
- `cli/tools/cdn.py`: prints the CDN URL for each path given, using `cdn_url` from `fetch.py`.
- `cli/tools/icons.py`: `uv run python tools/icons.py`, run from `cli/`. Keeps a growing map of the item icons we
  know of in `data/icons.json` and writes `data/icons.html`, a contact sheet (one tile per entry: the CDN image, id,
  module, name, URL) to open from disk. Sources are the banner calendar and a fixed seed of the 22 `im_` currency
  ids. The owner picks icons from the sheet and downloads them by hand, so `img/items/` stays hand-managed.
  `run(root, client)` is the one entry point; `tests/test_icons.py`.

## Invariants and rules

- `assets.py` skips files that already exist. Re-downloading changed art is a non-goal: delete the
  file by hand. It stops at once if `cwebp` is not on PATH. `tests/test_assets.py`.
- A download counts only when the response has an `image/*` content type: an unknown site file (not a CDN path)
  returns HTTP 200 with an HTML page.
- Only the small `si` icon is cached for NIKKEs. Currency and item icons are on the CDN
  (`icon/{module}/{resource_id}.webp`, `docs/cdn-map.md`) but `assets.py` never fetches them. The 8 site files
  are only the 8 currencies of the shiftyspad materials panel.
- The costume job needs every roledata file. If any is missing it exits before any request, and
  `tools/` never fetches roledata (`watch` does).
- `names.py` never writes, not even an `AuditLog` row. It asks for header text it needs when a header
  was renamed and never guesses one. Config errors exit with code 1. `tests/test_names.py`.
- Duplicate names are reported as `NikkeDatabase: duplicate name X (codes)`. They are fixed by hand
  in the sheet, because `watch` keys on `nameCode` and never re-appends a renamed row.
- The closest-match fallback tries a longest-prefix match (`name + " "`) before `difflib`, so a collab
  full name suggests the base name. Tabs missing from the sheet are skipped.
- `publish_news.py` and `publish_banners.py` are thin wrappers over `shiniri_cli/content.py` (also used by `watch`'s
  content PR); the notes below describe what that code does.
- `publish_news.py` (run after the shell's `news`): writes `ui/public/news/<contentId>.md` for each stored patch note
  and developer note not there yet (`--force` rewrites) and always rebuilds `index.json`
  (`{id, title, kind: patch|dev, date, published}`, newest first). `date` is `news.update_date` or
  `news.dev_note_month`. Both notes of one update date are published. It never deletes, so a note the game
  later pulls stays. Committed to git like the images; a note shows on the site after the next web release.
  `tests/test_publish_news.py`.
- `publish_banners.py` (run after the shell's `banners`): merges the `nikke` entries of `data/banners.json` (costumes stay there) into
  `ui/public/banners.json` (the `merge` of `banners.py`, so the committed history, which `data/` never had,
  is kept and stored entries never change) without the `source` field, and fails when there is no data file. Committed to git;
  the site has it after the next web release. `tests/test_publish_banners.py`.
- `cdn.py` with no paths prints usage to stderr and exits 2. It makes no network call and checks no URL.
- `icons.py` never writes to the sheet, not even an `AuditLog` row, and is never imported by `watch`.
- `icons.py` walks the whole calendar reply and takes every object that has both a `module` and a `resource_id`
  (`name` and `reward_type` when present; `skin_index` is ignored). An entry is the pair (module, resource id):
  the same id under two modules is two entries, because the module is part of the path.
- The map only grows. A new pair is added, a blank `name` or `reward_type` is filled from a later non-blank one, and
  nothing else is ever overwritten or dropped, so an id stays after its event leaves the calendar and a hand edit
  of the json survives a rerun. The seed is merged in on every run.
- Every entry gets one `HEAD` per run, 8 at a time, and stores `status` and `found`. `found` needs HTTP 200 and an
  `image/*` content type, so a 404 and a 200 page are both misses. A request that fails outright is reported and
  that entry keeps its earlier `status` and `found` (a new entry has none, and the contact sheet shows it as not checked).
- The calendar is fetched first, with `banners.fetch`. If it fails or answers badly the run raises and writes
  neither `icons.json` nor `icons.html`, so the seed alone is never written as a fresh map.
  `tests/test_icons.py`.

## Owns

`data/icons.json` and `data/icons.html` (git-ignored; the contact sheet is derived and never read back). News goes to `ui/public/news/` and banners to `ui/public/banners.json` (committed). Images go to `ui/public/img/` and are committed to git (about 8 KB per NIKKE).

## Gotchas

- Committing the images is deliberate (see `docs/decisions/0007-images-in-git-urls-computed.md`).

## Known gaps

- `icons.py` only sees events while they are on the calendar and is not part of `watch`, so one that starts and
  ends between two manual runs is missed. Mold ids enter the map only if an event rewards them or the owner
  adds one to `icons.json` by hand. Picked icons are downloaded by hand.
