# Banners page (spec)

Branch: `feat/banner-calendar`, on top of `017ee1f` (the text calendar on the Event page).
Not a sheet-contract change: read-only, no manual sheet step.

## Why

The calendar section on the Event page is a plain text list. It has little impact next to the
game's own banner art, and it splits character and costume banners only by a label.

## Changes

1. New page `ui/src/pages/Banners.vue` at `/gacha/banners`. Nav order in Gacha becomes Pulls,
   Costumes, Banners, Spending (`router/nav.ts`, `router/index.ts`, `nav.test.ts`).
2. Two stacked sections, "Character banners" then "Costume banners" (`kind` `nikke` / `costume`).
   Each lists what `comingUp` returns for that kind: running first, then announced by start.
   Past banners are not shown, the game's calendar never lists them.
3. Each card: large image, name (costume banners: costume name plus NIKKE), `start → end`, and
   `bannerTag`. Live cards get an accent, announced ones stay muted.
4. Images, all bundled locally:
   - character banner: `nikkeIcon(resourceId)` from the banner's `resourceId`, no sheet read.
   - costume banner: the CostumeDatabase row matching `nikke` and `costumeName`, through
     `costumeImage(image)`. No match (an announced costume is often not in the sheet yet) falls back to
     the NIKKE icon, with the name from `banners.json`.
5. New `bannersStore`: loads `readBanners` and `readCostumes`. Event keeps its own
   `banners` load for the lock.
6. Empty kind: one line, "No character banners listed yet. The calendar updates on patch day."
   (same for costume). A missing `banners.json` shows that line in both sections, no error.
7. Remove the "Banner calendar" section from `Event.vue`. The lock and autofill stay. `comingUp`
   and `bannerTag` stay in `services/banner/banners.ts`, plus a split by kind if the page needs one.
8. Read-only: never touches the Event lock.

## Not in scope

Past banners, a glossary entry (the page is a UI detail; **Banner calendar** keeps meaning the
game's list).

## Tests and docs

- `banners.test.ts`: the kind split and the costume-to-image match with its fallback.
- `nav.test.ts`: the new order.
- Docs: `docs/state/ui-pages.md` (drop the Event calendar paragraph, add the Banners page),
  `docs/state/ui-navigation.md` (nav and route).
