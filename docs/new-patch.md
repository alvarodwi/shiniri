# New patch checklist

What to do by hand after each patch. A patch brings 3 new NIKKEs at most.

`watch` on the homeserver appends the new `NikkeDatabase` and `CostumeDatabase` rows by itself. Wait for
those rows before step 2. Commands run from `cli/` on the dev machine.

## 1. Fetch the patch

With `config/content.json` set, `watch` does the banner and news steps below itself once a game day: it pushes
`chore/content-<day>` and opens a PR and sends its link on Telegram (a compare link if `gh` fails); merge it. Still by hand: images, `NikkeDatabase` edits.

1. `uv run shiniri-cli`, then `sync` (reference files and roledata) and `news` (patch notes).
2. `banners` in the shell (every patch, and at least every two weeks), then
   `uv run python tools/publish_banners.py` and commit `ui/public/banners.json`. The calendar never lists past
   banners, so a skipped run loses them.

The patch note itself is in `data/parsed/news/` (Markdown, one file per note); read it for anything below.

## 2. NikkeDatabase

For each new row:

- `nikke`: rename it if the game data name isn't the one you want, as with collab names. Do this early,
  because later rows in other tabs copy the name from here.
- `releaseDate`: the `start` of the NIKKE's banner in `data/banners.json` (see **Release date** in
  `../GLOSSARY.md`: it can be later than the update date). For a free or Liberation NIKKE there is no banner:
  read the patch note in `data/parsed/news/`.
- `limited`: Abnormal NIKKEs are already `TRUE`. Set a seasonal limited one to `TRUE` yourself.

## 3. CostumeDatabase

Check each new row against the costume section of the patch note in `data/parsed/news/`:

- `source`: fill it if blank, with the exact text used by other rows.
- `releaseDate`: fill it if blank. A rerun never changes it.
- `priceUsd` is a formula. Never type in that column; fix `source` instead.

## 4. Images

`uv run python tools/assets.py` (needs `cwebp`; the content PR already does this when `cwebp` is on the server), then commit the new files in `ui/public/img/`. The live
web app shows them after the next release (`../ui/CLAUDE.md`).

## 5. Check names (optional)

`uv run python tools/names.py` lists names in the gacha tabs that aren't in `NikkeDatabase`. It sweeps the
sheet in `config/sheets.json`; pass the real spreadsheet id to check that one.

## 6. Release

A regular patch ships only content (images, `banners.json`), so it is a **patch** bump: `X.Y.Z` becomes
`X.Y.(Z+1)`, commit `chore: bump to version X.Y.(Z+1)`. Follow **Release** in `../ui/CLAUDE.md`. If a feature
branch merged since the last release, bump minor instead.
