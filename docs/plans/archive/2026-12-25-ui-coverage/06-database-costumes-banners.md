# 06: Nikke Database, Costumes and Banners

Status: done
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

- [x] Database: search and filters with their count, no match, and more tiles near the bottom.
- [x] A Nikke's print: its details, changing the costume, and moving to its neighbours if the viewer offers it.
- [x] Costumes: by month, the total spent, search with no match and clearing it, and a print turned to its details.
- [x] Banners: live and next, shared dates, and none coming up.
- [x] Art that fails to load falls back to what the page shows without it.
- [x] The Nikke sheet: search, filters, picking and closing, with focus returned.
- [x] A failed load and trying again, on each page that offers it.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 99.76% of lines (408 of 409). The `.vue` files went from 84.39% to 89.89% (2,071 of 2,304).
- **Helpers added:**
  - `images.ts`: `serveImage(src, pixels)` answers an image address, and `cutOut(size, box)` makes a see-through image with one solid box.
    `new Image()` loads or fails by itself. An `<img>` on a page needs `trigger('load')` or `trigger('error')`. The canvas now scales what
    is drawn on it.
  - `nikkes.ts`: `nikke(name, more)`, a Nikke as the app reads it, for mounting a component directly. `nikkes(...)` in `sheet.ts` still makes
    sheet rows.
  - `sheet.ts`: `costumes(...)` also takes `grade`, `source`, `image` and the owner's `priceUsd`.
- **Traps:**
  - `button` and `press` turn a non-breaking space in a name into a plain one.
  - A key sent to an element with `trigger` arrives whatever has the focus. Only a real browser shows that a key is lost.
  - Moving the focus off an element that turns `inert` or `disabled` is also something happy-dom doesn't do.
- The Database offers no "Try again", so its test leaves the page and comes back. That gap is in `bugs.md`.
- Not tested on purpose: dimmed filters, the wavy line under a last day, the element's tint and an unowned costume's fading are drawing only.
- Eight bugs fixed:
  - Banners took what comes next for live when nothing was live, with the wrong date.
  - Costumes said "1 costumes shown", lost the name of a costume without one, and showed a broken image when both files were
    missing.
  - The Database got stuck among Nikkes without an art number, and its viewer showed an icon for a blank attribute.
  - The Nikke sheet showed a broken image for a pick whose portrait is missing, and an attribute icon could be placed by the glyph of the one before it.
- Their tests are in the commits after them. Seven entries added to `bugs.md`. None writes wrong data.
- The review broke 107 lines by hand, and two reviewers read the diff. What they found is covered or in `bugs.md`.
