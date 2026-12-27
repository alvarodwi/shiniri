# Banner lock: rate-up picker follows the banner calendar

**Update:** the summary backfill described below was run once and then removed with the summarizer
(`docs/decisions/0010-no-patch-note-summaries.md`). `banners` now reads the calendar only, with names from the
game list; the backfilled entries stay in `banners.json` as `source: summary`.

Decided in a grilling session on 2026-11-29. Term **Banner** is in `GLOSSARY.md`. No sheet contract change,
so no manual sheet step.

## Intent

The Event page lets any SSR be the rate-up. Narrow the rate-up picker to the banners live on the entry date,
using banner data taken from the game's own calendar, not from the flaky patch-note summaries.

## Goals

- `shiniri-cli` shell command `banners`: fetches the calendar and unions new banners into
  `cli/data/banners.json` (gitignored).
- The same command imports the old banners once from `cli/data/summaries/` (backfill).
- `cli/tools/publish_banners.py`, a dev-only tool that exports `cli/data/banners.json` to the committed
  `ui/public/banners.json`, like `publish_news.py` (ADR 0007: game reference data lives in git).
- Event page: soft lock of the rate-up picker by entry date.
- A `banners` step in `docs/new-patch.md`.

## Non-goals

- No `watch` job, nothing new on the homeserver.
- No banner history or calendar view. Both are later specs that read the same `banners.json`.
- `rateUpType` stays manual: the calendar only says `PickupGachaEvent`.
- Arena, raid, simulation room and event modules of the calendar are dropped.
- The lock never blocks a save.

## Source

`GET https://api.blablalink.com/api/ugc/direct/standalonesite/Dynamics/GetCalendarDetail`, no login, with
the headers `fetch.py` already sends. It serves only what is running or upcoming, never past banners.
Read `data.character_gacha.items[]` (`characters[].{name, resource_id}`, `start_time`, `end_time`, unix
seconds) and `data.skin_gacha.items[]` (`type` of `BoxGachaEvent`/`SeasonPass`/`LoginEvent`, `resource_id`,
`costume_name`, `costume_index`). Record the endpoint and a check date in `docs/cdn-map.md`.

Unknown until a real one is fetched: whether a live Pilgrim banner shows up in `character_gacha`, and
which `skin_gacha` types are banners (`BoxGachaEvent` is the costume rerun; keep only that one until seen
otherwise).

## Data

Entry: `{kind: "nikke" | "costume", resourceId, name, costume?, start, end, source: "calendar" | "summary"}`.
`start` and `end` are game-day strings (`YYYY-MM-DD`), both included. Same banner: same `kind + resourceId + costume` with overlapping windows, so a day of drift
between two sources makes no duplicate and a rerun (a later window) is its own entry. An existing entry is never rewritten.

- **Calendar:** game day by the +4h rule of `gameDay` (reset at 20:00 UTC). Sky ends at 19:59:59 UTC, which
  is game day 2026-12-02.
- **Summary backfill:** read `New Nikkes` (recruit type `Special Recruit` or `Limited-Time Recruitment`) and
  the `Costumes` table. Summary dates are the JST dates the note prints, so `end` is one day later than the
  game day: subtract one day from `end`, keep `start`. Resolve names to `resourceId` through the `NikkeDatabase` tab of the sheet (the owner's names, so no alias
  file), and store the sheet's name. A note's manufacturer must fit the sheet's. A name that doesn't resolve is
  printed with its closest sheet name, never guessed. Costume names stay verbatim. Spot-check three old banners against known windows before trusting
  the shift; Sky (summary 12-03, calendar 12-02) is the first.

Real banners overlap: Marian: Queen 10-29 to 11-19, Scarlet: Goddeath 11-05 to 11-26 and Sky 11-19 to
12-02 were live together.

## UI

`ui/public/banners.json` is fetched once, relative to `import.meta.env.BASE_URL`, like the news index. A
pure function in `ui/src/services/banner/` returns the nikke banners live on a date. The match is on
`resourceId` against `NikkeDatabase`, which survives the owner's renames of collab names.

On the Event page (`eventStore` getter `pool`):

- Picker shows only the rate-ups live on `entry.date`, and a "Show all" toggle, always available, restores
  the full picker.
- No banner live on the date (gaps, old reruns, file missing or failed to load): the full picker, silently.
- Exactly one live and `rateUpName` empty: pre-fill it. A hand-picked rate-up is never overwritten. The
  pre-fill must not make the form dirty (`isEntryDirty`).
- The picked rate-up stays selectable even if it is outside the window, so editing the date never wipes it.
- Collab-only Abnormal filtering and `canDrop` stay as they are.

A fetch failure never blocks the form.

## Tests

- Python: calendar parse (game-day conversion, both items kinds, dropped modules, dedupe key, rerun is a new
  entry, never rewrite), summary backfill (end minus one day, unresolved names reported, costumes), the
  export tool.
- UI: the live-on-date function (inclusive ends, overlap, no match, missing file), the store getter
  (toggle, empty fallback, single pre-fill, no overwrite, stays dirty-free).

## Docs on finish

`docs/state/cli-tools.md` (command and tool), `docs/state/cli-shell.md` (the command),
`docs/state/ui-pages.md` (Event lock), `docs/cdn-map.md` (endpoint), `docs/new-patch.md` (step).
`activity-calendar-blabla.js` in the repo root is the site's calendar chunk, kept for reference only; delete
or move it out of the repo before committing, it must not ship.

## Branch

`feat/banner-lock` from `develop`. The data reaches the site after the next web release, because
`ui/public/banners.json` is committed.
