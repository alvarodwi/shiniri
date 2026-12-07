# Nikke database page

Status: ready-for-human (spec, no code yet)

## Goal

A read-only page that browses every Nikke with the full art. `ui/public/img/nikke/full/` (400 files, 67 MB)
is committed but unused (decision 0007, `2026-12-06-full-art.md`). The Costumes page stays owned-only
(decision 0015) and is not changed.

## Scope

- UI only. No sheet contract change, no CLI change, no manual sheet step.
- Route `/info/database`, nav label "Database" with a database icon, in the Info group after Log
  (`ui/src/router/nav.ts`, `ui/src/router/index.ts`; update `nav.test.ts`).
- Pure database: no `RosterLog` join, no per-Nikke owned state. Costume owned-ness shows only in the detail view.
- Out of scope: deep links from Costumes or Banners, a Costume tab on this page, stats beyond the sheet columns.

## List

- A grid of cards, one per Nikke, art `mi/mi_c{rid:03}_00_s.webp` (11 MB across all files), name, small attribute icons
  (`attrIcon`), Limited badge. Costumes-page batching (24 at a time, IntersectionObserver), sticker tilt and `BackToTop`.
- Sort: newest `releaseDate` first, undated last (stable, like `newestReleaseFirst`).
- Name search plus the five picker filters (manufacturer, class, weapon, element, burst) with facet counts.
- Extra filters on this page only: rarity (SSR, SR, R) and Limited / Overspec toggles. The picker keeps its five.
- Missing `mi` file: letter tile (the existing `broken` set pattern).

## Shared filter UI

Extract the search box, filter panel and facet logic from `ui/src/components/nikke/NikkeSheet.vue` into one
component both use. The picker's behaviour and tests do not change. The page renders its own card grid, because
the picker's `si` tiles are too small for the art. `filterNikkes` / `facetCounts` / `FILTER_KEYS` in
`services/nikke/nikkeDatabase.ts` take the new rarity and toggle filters without changing the picker's results.

## Detail view

- Tap a card: the native `<dialog>` viewer used by `Costumes.vue` (focus trap, Esc, inert page).
- Shows `full/c{rid:03}_{skin:02}.webp`, the attributes (rarity, manufacturer, class, weapon, element, burst, release
  date) and Limited / Overspec badges. A strip of the Nikke's skins sits under the art; tapping one swaps the large art.
- Missing `full` file: no big image, text still shown.

## Skins and the costume join

- Base skin `_00` comes from `Nikke.resourceId` and is always shown as owned.
- Costumes come from `CostumeDatabase` (`readCostumes`). `image` is `character/mi/mi_c{rid:03}_{skin:02}_s.webp`
  (`cli/src/shiniri_cli/roledata.py` `image_path`). Parse `rid` and `skin` from it with one regex, join to
  `Nikke.resourceId` on `rid` (not the `nikke` name: the owner renames collab names by hand), and derive the
  `full` and `mi` URLs by path swap, as `costumeImage` does. A path that does not parse is left out of the strip.
- Strip order: skin index ascending. Owned normally; unowned dimmed, with grade and price if known (`priceUsd`).
- `CostumeDatabase` read fails: the page still shows Nikkes with base skins only.

## Data

Nikkes and costumes load through the existing session-cached store reads (`readNikkes`, `readCostumes`; see
`costumeStore.ts`). Nothing is cached in the services. A new `nikkeStore` is added only if no store already holds `readNikkes`.

## Tests

- `nikkeDatabase.test.ts`: new filters (rarity, limited, overspec) and that the picker's five-filter results are unchanged.
- New pure helper test: parse `image` into `{rid, skin}`, group costumes by `rid`, drop unparseable paths.
- `nav.test.ts` for the new entry. The picker's existing tests must still pass.

## Docs and branch

- Branch `feat/nikke-database` from `develop`, merged back only when it can ship.
- On finishing, `/sync-state`: new `docs/state/ui-database.md`, route and nav in `ui-navigation.md`, shared filter
  component in `ui-pages.md`, and the CLAUDE.md state-docs list.

## Risks

- Deploy grows by `full` (67 MB, about 135 KB per new skin). Within Cloudflare's per-file and file-count limits.
- Extracting the filter UI touches the picker used by every form page; keep its tests green.
