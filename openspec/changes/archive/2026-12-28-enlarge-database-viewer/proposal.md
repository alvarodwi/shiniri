# Proposal

## Why

The Database viewer shows its art much smaller than the Costumes viewer. It reserves 28.5rem of the screen for the skin strip, icons, note and footer, and it shows the whole square canvas with its empty margins. By the CSS, the art is 388px tall on a 390x844 phone, where the Costumes card is 528px and also zooms to the figure.

## What Changes

- The Database viewer becomes a flip card like the one on Costumes: the full art on the front, the details note on the back.
- The art is zoomed so the figure fills the card. Nikkes are no longer shown at relative height (short ones standing lower than tall ones).
- The front keeps the element colour, the faint vertical name and the five attribute icons. The release date, rarity, Limited and Overspec marks, and the picked skin's name and price move to the back, one tap away.
- The skin strip stays above the card, on both faces. Picking a skin or stepping to another Nikke shows the front.
- Missing full art falls back to the thumbnail, then to the Nikke's name, instead of the first letter.
- Costumes looks and behaves as before, except that the glow and dots on the front now dim in the night theme, as its spec already said. The grid on both pages is unchanged.

No sheet contract change and no manual step on the sheet. The CLI is not affected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-database`: the viewer shows its art on a card that turns to the details, zoomed to the figure, with a new fallback for missing art.

## Impact

- `ui/src/pages/DatabasePage.vue` and `ui/src/pages/CostumesPage.vue`, plus a new shared component in `ui/src/components/`.
- `ui/src/pages/DatabasePage.test.ts`: the viewer tests change. `CostumesPage.test.ts` should pass untouched.
- `DESIGN.md` and the Notes of the `ui-database` and `ui-costumes-banners` specs.
- No new dependency and no new art.
