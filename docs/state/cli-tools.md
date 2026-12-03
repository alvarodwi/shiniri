# CLI dev tools

## Purpose

Scripts in `cli/tools/` that the owner runs by hand on their own machine. They are not part of the
`shiniri_cli` package and `watch` never imports them (`cli/CLAUDE.md`).

## Public surface

- `cli/tools/assets.py` (a wrapper over `src/shiniri_cli/assets.py`, which `watch`'s content PR also calls):
  `uv run python tools/assets.py`, run from `cli/`. Downloads images into
  `ui/public/img/` and encodes them to WebP with `cwebp -q 82 -m 6`, four downloads at a time. Jobs:
  `nikke_jobs` (the small `si` icon per NIKKE), `item_jobs` (8 resource icons from
  `cli/tools/items.json`), `costume_jobs` (the `mi` costume image, from roledata).
- `cli/tools/names.py`: read-only sweep of the gacha sheet. Reports names in the data tabs that are
  not in `NikkeDatabase`, and suggests the closest one. `COLUMNS` maps each tab to its name columns by
  header text.
- `cli/tools/cdn.py`: prints the CDN URL for each path given, using `cdn_url` from `fetch.py`.

## Invariants and rules

- `assets.py` skips files that already exist. Re-downloading changed art is a non-goal: delete the
  file by hand. It stops at once if `cwebp` is not on PATH. `tests/test_assets.py`.
- A download counts only when the response has an `image/*` content type: an unknown resource icon
  returns HTTP 200 with an HTML page.
- Only the small `si` icon is cached for NIKKEs. Resource icons are not on the CDN; they come from 8
  site files.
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
- `publish_banners.py` (run after the shell's `banners`): merges `data/banners.json` into
  `ui/public/banners.json` (the `merge` of `banners.py`, so the committed history, which `data/` never had,
  is kept and stored entries never change) without the `source` field, and fails when there is no data file. Committed to git;
  the site has it after the next web release. `tests/test_publish_banners.py`.
- `cdn.py` with no paths prints usage to stderr and exits 2. It makes no network call and checks no URL.

## Owns

News goes to `ui/public/news/` and banners to `ui/public/banners.json` (committed). Images go to `ui/public/img/` and are committed to git (about 8 KB per NIKKE).

## Gotchas

- Committing the images is deliberate (see `docs/decisions/0007-images-in-git-urls-computed.md`).
- `git status` shows `ui/public/img/item/*.webp` as modified when the tool re-encodes them.

## Known gaps

- None found in code.
