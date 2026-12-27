# UI page: Database

## Purpose

A read-only browser of every Nikke with the full art, at `/info/database` (nav label "Database", Info group after Log).
Pure database: no `RosterLog` join, no owned state for Nikkes. Nothing is written to the sheet. Paths are under `ui/src/`.

## Requirements

### Requirement: Nikke list

The page SHALL list every Nikke, newest release first and undated last.

#### Scenario: Blank attribute

- **WHEN** a Nikke has no value for an attribute
- **THEN** no icon shows for it

### Requirement: Skins join on the resource id

A costume SHALL be joined to its Nikke by `rid`, never by name.

Skins: `parseSkin`, `skinsByRid`, `skinArt` in `services/costume/costumeDatabase.ts`. A costume joins on `rid`
(`Nikke.resourceId`), never on the name, because the owner renames collab names by hand.

#### Scenario: Renamed collab Nikke

- **WHEN** the owner renames a Nikke in the sheet
- **THEN** its skins still show

### Requirement: Viewer

The viewer SHALL show a Nikke's full art and skins and step through the filtered results.

#### Scenario: Costume read fails

- **WHEN** the costumes can't be read
- **THEN** only base skins show

#### Scenario: Unowned skin

- **WHEN** an unowned skin is picked
- **THEN** the note says `not owned` and its price

### Requirement: Attribute icons

White glyphs SHALL sit on a hexagon that matches the coloured icons.

#### Scenario: Blocked canvas

- **WHEN** the image's pixels can't be read
- **THEN** the glyph falls back to `object-fit: contain`

## Notes

### Detail: Nikke list

List: newest `releaseDate` first, undated last, stable. Text that isn't a date counts as undated (`cellToDateOrBlank`). 24 cards at a time through `useNearBottom` (`utils/nearBottom.ts`, a scroll listener; IntersectionObserver never fired on Firefox mobile), `BackToTop`,
`.photo-sticker` print of `mi/mi_c{rid}_00_s.webp` tilted by `stickerStyle(nameCode)`. Missing art shows the name in a dashed slot. The five attribute icons sit under the name; a blank attribute shows no icon, here or in the viewer.

### Detail: Viewer

Viewer: a `PrintViewer` (native `<dialog>`: focus trap, Esc, inert page; shared with Costumes, see
`ui-costumes-banners/spec.md`, as are `PrintTile` for the grid prints and `usePaged` for the batches). Large art `full/c{rid}_{skin}.webp`, a strip of skins
(base always owned, unowned dimmed with grade and `priceUsd`), the five attribute icons as stickers under the figure's
feet, a rarity seal and Limited / Overspec stamps. The figure is placed by its drawn pixels (`measure`, `BASELINE`),
not its canvas. A missing `full` file leaves the text only. A failed costume read leaves base skins only. A failed read of the Nikkes shows its message with "Try again".
The note names the skin on show (costume name, grade; unowned adds `not owned` and its price), since the strip has
no text. Arrow keys, a swipe and the ‹ › tapes step through the filtered results (the skin resets to base); the
footer is `components/ViewerFooter.vue`, shared with Costumes. Skin thumbnails have a 44px hit area.
The dialog is one size for every Nikke: the strip row (hidden when a Nikke has no costumes), the date line and the two-line name keep their height,
and the print window is `100dvh - 28.5rem` (16rem to 36rem), so it never scrolls.

### Detail: Attribute icons

Attribute icons: the manufacturer, class and weapon glyphs are white, so `AttrIcon` (`chip`) sets them on a
pointy-top hexagon in keyline and sepia, the shape of the coloured element and burst icons. Rim, inset and glyph size
are percentages of the box, so a chip and a coloured hex match at every size. The glyph is centred by its drawn bounds
(`measureIcon`, cached per URL); on a blocked canvas the image falls back to `object-fit: contain`.

### Public surface

- Page: `pages/DatabasePage.vue`. Stores: `stores/nikkeStore.ts` (`readNikkes`, `error` and `status`, no cache) and
  `costumeStore` (the skins). Route in `router/index.ts`, entry in `router/nav.ts` (`nav.test.ts`).
- Filters: `components/nikke/NikkeFilters.vue`, shared with the picker (`NikkeSheet.vue`); `extra` adds Rarity and the
  Limited / Overspec toggles, which only this page uses. Logic is `filterNikkes`, `facetCounts`, `FILTER_KEYS` in
  `services/nikke/nikkeDatabase.ts` (`nikkeDatabase.test.ts` keeps the picker's five-filter results unchanged).
- Attribute icons: `components/nikke/AttrIcon.vue` with `services/nikke/iconFit.ts` (`iconFit.test.ts`).

### Owns

Nothing. `ui/public/img/nikke/full/` (committed art, ADR 0007 in `docs/decisions/`) grows by about 135 KB per new skin.

### Gotchas

- `measure` and `measureIcon` read pixels, so the art must be same-origin.
- The Costumes page stays owned-only (ADR 0015); do not add unowned costumes there.

### Known gaps

No deep links from Costumes or Banners, no Costume tab, no stats beyond the sheet columns.
