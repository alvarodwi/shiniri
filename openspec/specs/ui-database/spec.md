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

The viewer SHALL show a Nikke's full art and skins on a card that turns to its details, and step through the filtered results.

#### Scenario: Costume read fails

- **WHEN** the costumes can't be read
- **THEN** only base skins show

#### Scenario: Unowned skin

- **WHEN** an unowned skin is picked and the card is turned
- **THEN** the note says `not owned` and its price

#### Scenario: Turn the card

- **WHEN** the owner taps the art
- **THEN** the card turns to the details note, which offers a way back to the art

#### Scenario: Pick a skin from the details

- **WHEN** the details are showing and the owner picks a skin
- **THEN** the card shows its front with that skin's art

#### Scenario: Next Nikke

- **WHEN** the owner swipes, presses an arrow key or taps a step button
- **THEN** the next filtered Nikke opens on its front with the base skin

### Requirement: Viewer art fills the card

The viewer SHALL scale the art to the drawn figure rather than its empty canvas, keeping the face in view.

#### Scenario: Wide empty margins

- **WHEN** the figure covers only part of its canvas
- **THEN** the art is enlarged and centred so the figure fills the card

#### Scenario: Art missing

- **WHEN** the full art file is missing
- **THEN** the thumbnail shows, or else the Nikke's name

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
`ui-costumes-banners/spec.md`, as are `PrintTile` for the grid prints and `usePaged` for the batches) holding a strip of
skins over a `components/FlipCard.vue`, the card Costumes uses. The card scales the art to its drawn figure, so Nikkes don't show their relative height (ADR 0027).
The front is `full/c{rid}_{skin}.webp` on a mat in the element's note colour, with the name faint and huge up the right margin behind the figure, the five attribute
icons as stickers over its feet, and "Details ↻" in the top left corner. A missing file falls back to the `mi` thumbnail, then to the name. The front is one button, so its label (`cardLabel`) names the attributes.
The back is a note in the same colour: a thumbnail print, Limited / Overspec stamps and a rarity seal, the name, the release date, and
the skin on show (costume name, grade; unowned adds `not owned` and its price), since the strip has no text. The Art tape turns it back.
The strip (base always owned, unowned dimmed with its `priceUsd`) stays in reach on both faces, and its thumbnails have a 44px hit area. Opening, stepping and picking a skin all show the front.
A failed costume read leaves base skins only. A failed read of the Nikkes shows its message with "Try again".
Arrow keys, a swipe and the ‹ › tapes step through the filtered results (the skin resets to base); the
footer is `components/ViewerFooter.vue`, shared with Costumes.
The dialog is one size for every Nikke: the strip's row keeps its height when a Nikke has no costumes. `--flip-reserve` (14.75rem) is the height the card leaves for the strip and the footer, so the dialog doesn't scroll on a phone 667px tall or more.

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

- `artBounds` (`utils/artBounds.ts`) and `measureIcon` read pixels, so the art must be same-origin.
- The Costumes page stays owned-only (ADR 0015); do not add unowned costumes there.

### Known gaps

No deep links from Costumes or Banners, no Costume tab, no stats beyond the sheet columns.
