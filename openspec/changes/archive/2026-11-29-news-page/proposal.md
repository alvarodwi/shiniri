# News page: patch notes and developer notes in the web app

Decided in a grilling session on 2026-11-29. Terms (News, Patch note, Update date, Developer note) are in
`GLOSSARY.md`. No sheet contract change, so no manual sheet step.

## Intent

`news` already downloads the game's patch notes and developer notes and rebuilds Markdown from them in
`cli/data/parsed/news/` (gitignored). Publish that Markdown in the web app so it can be read and filtered
by month and year.

## Goals

- A News page in the web app: list, filter by kind, year and month, read a note inline.
- `cli/tools/publish_news.py`, a dev-only tool that exports the notes to `ui/public/news/`.

## Non-goals

- Summaries (`data/summaries/`) are not published.
- Embedded images are not downloaded; the 5 notes that have them keep the game's CDN links.
- No search, no per-user state, no remembered filters.
- The tool never deletes a published note.

## Design

**Nav.** The Log group becomes Info with a sub-row: News (`/info/news`, the default for `/info`) then
Log (`/info/log`). `/log` redirects to `/info/log` in `ui/src/router/redirects.ts`. Update `NAV`,
`groupOf`, `nav.test.ts`, `redirects.test.ts` and `docs/state/ui-navigation.md`.

**Files.** `ui/public/news/<contentId>.md` plus `ui/public/news/index.json`, committed like the images
(ADR 0007). Both notes of a pair with the same update date, and both November 2022 developer notes, are
published: each has its own id.

`index.json`: `[{id, title, kind: "patch" | "dev", date, published}]`. `date` is the update date
(`news.update_date`) or the first of the developer note's month. `published` is the publish time as an
ISO timestamp. Titles are whitespace-normalised. The UI never parses titles or dates out of them.

**Tool (`cli/tools/publish_news.py`).** Run from `cli/` after `news` in the shell. Reads `news.stored_articles`,
uses `news.markdown`, `update_date` and `markdown_names`' month logic (extract the dev-note month into a
shared function in `news.py` rather than duplicating it). Writes `<id>.md` only when missing (`--force`
rewrites), always rewrites `index.json` from every stored article. `atomic_write` for every file. Neither
`shiniri_cli` nor `watch` import it.

**Page (`ui/src/pages/News.vue`).** Fetches `index.json` once (relative to `import.meta.env.BASE_URL`).
Newest first by `date`, then `published`. Three `TapGroup`s: kind (All, Patch notes, Developer notes),
year, month (disabled until a year is picked; only years and months present in the index). Opening a
note sets `?note=<id>` and shows it inline with a back link; the note's `.md` is fetched then. Render with
`marked`, sanitise with `DOMPurify`, both imported dynamically so they load only on this page. Errors
(index or note failing to load) show a message with Retry, like the Log page.

## Tests

- Python: `tools/publish_news.py` export (names, index fields, dev-note month, duplicate pairs, skip-existing,
  `--force`); the extracted month function.
- UI: filter logic as a pure function in `ui/src/services/news/` (kind, year, month, sort, available
  years and months); nav and redirect tests.

## Docs on finish

`docs/state/ui-navigation.md` (group and routes), a new news section in `docs/state/cli-tools.md` and
`ui-pages.md`. No ADR: it follows ADR 0007.

## Branch

`feat/news-page` from `develop`. Notes appear on the site after the next web release.
