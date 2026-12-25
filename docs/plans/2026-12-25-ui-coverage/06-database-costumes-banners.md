# 06: Nikke Database, Costumes and Banners

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Nikke Database, Costumes and Banners pages, and the sheet and filters for choosing a Nikke.

## Decisions

- Fake image loading and the canvas for `iconFit.ts` and `artBounds.ts`. If 03 or 04 is done, extend their fakes in
  `src/testing/`.
- `iconFit.ts` caches each icon by its address for the whole module. Use a new address for each test.
- Test `NikkeSheet` and `NikkeFilters` directly for their other branches.

## Files to cover

- `pages/`: `DatabasePage`, `CostumesPage`, `BannersPage`
- `components/`: `PrintTile`, `PrintViewer`, `ViewerFooter`
- `components/nikke/`: `AttrIcon`, `NikkeFilters`, `NikkeSheet`
- `services/nikke/iconFit.ts`, `utils/artBounds.ts`

## Acceptance

- [ ] Database: search and filters with their count, no match, and more tiles near the bottom.
- [ ] A Nikke's print: its details, changing the costume, and moving to its neighbours if the viewer offers it.
- [ ] Costumes: by month, the total spent, search with no match and clearing it, and a print turned to its details.
- [ ] Banners: live and next, shared dates, and none coming up.
- [ ] Art that fails to load falls back to what the page shows without it.
- [ ] The Nikke sheet: search, filters, picking and closing, with focus returned.
- [ ] A failed load and trying again, on each page that offers it.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
