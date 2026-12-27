# UI pages: Costumes and Banners

## Purpose

The Gacha group's two read-only pages, set as Paperback album and playbill (DESIGN.md). Neither
writes to the sheet. The pull forms and Spending are in `ui-gacha/spec.md`. All paths are under `ui/src/`.

## Requirements

### Requirement: Costume album

The Costumes page SHALL show owned costumes, newest release first, grouped by month.

#### Scenario: No release date

- **WHEN** a costume's `releaseDate` isn't a date
- **THEN** it is under "Undated", at the end

#### Scenario: Search

- **WHEN** the owner searches
- **THEN** the count reads "N of M shown"

### Requirement: Costume viewer

Opening a costume SHALL show its full art on a card that turns to its details.

#### Scenario: Art missing

- **WHEN** the full art file is missing
- **THEN** the thumbnail shows, or else the name

#### Scenario: Next costume

- **WHEN** the owner swipes or presses an arrow key
- **THEN** the next shown result opens on its front

### Requirement: Banner playbill

The Banners page SHALL list the NIKKE banners running now and announced, from `banners.json` only.

#### Scenario: Nothing announced

- **WHEN** no banner starts later
- **THEN** the next act reads "to be announced"

#### Scenario: Refresh fails

- **WHEN** a Refresh fails
- **THEN** the banners already shown stay

## Notes

### Detail: Costume album

Costumes: reads by header (`readCostumes`); `priceUsd` is an optional column (Free = 0 shows a Free sticker, blank or
text shows none); `releaseDate` is column H, a date serial or typed text (undated when it isn't a date, `cellToDateOrBlank`). `costumeImage` accepts only
`character/mi/<name>.webp`. The page column is `max-w-2xl`; the album is a fixed two columns and ends with an "End of the album" line once every result is loaded (never on a no-match search). Paperback album: search, the owned count with the total spent, and a
Refresh tape on a yellow note; then owned costumes sorted by `newestReleaseFirst` (newest release
first, undated last, equal dates keep newest-id first) and grouped by `byReleaseMonth` under a
running head per month ("NOVEMBER 2026 · 3", "Undated"). The sort runs before the 24-at-a-time
slice, so a later batch never holds a newer costume. Each costume is a `PrintTile` (a 2:3
`.photo-sticker` print, tilted by `stickerStyle(costumeId)` so it keeps its tilt under search) in two
columns, the even one dropped. Month heads count the whole result, not the batch shown. While
searching the count reads "N of M shown". Both counts add "$X spent", unless it is 0.

### Detail: Costume viewer

Costumes viewer: a `PrintViewer` holding a flip card (`components/FlipCard.vue`, shared with Database: the two faces, the mat, the art placement and the fallbacks; the page fills the back). The front is the 2048² cut-out, die-cut with a keyline on a dotted mat in the back note's pastel,
`full/c{rid}_{skin}.webp` (`parseSkin(image)` → `skinArt('full', ...)`) in a 2:3 card that fills the panel. `utils/artBounds.ts` measures the drawn figure's box on load; the canvas is scaled so the figure fills the card width (at least the plain fit) and the window is centred on it, so a wide pose is cut at the canvas edges rather than shown small. A figure taller than the card hangs its head 4% from the top (zoom capped so the figure is at most 1.3 cards high), so the face always stays in; a
missing file or an unparseable path falls back to the `mi` thumbnail, then to the name. The card's tilt is a twentieth of the grid's and its perspective is deep (3000px), because anything wider
overflows the dialog and adds a scrollbar. Tapping the card turns
it to a pastel note (colour by costume id): a tilted thumbnail print (48% of the note width) with the grade as an ink stamp beside it, the name below it in full note width in display type, ruled date and source rows and the price as a count sticker; the Art tape turns it back; the name, costume name and source are line-clamped to two lines, so the note never scrolls and its footer stays pinned. The front carries a "Details ↻" sticker. Below the card, on both faces: ‹ Close › tapes (the arrows at least 44px wide, greyed when disabled) and "n of N", in a fixed light ink because it sits on the dark backdrop in both themes. The rule rows sit directly under the header (the spare height falls above the footer), and the header has a small inset so the tilted print keeps clear of the note edge. Stepping resets the card to the front. A grid tile's keyboard focus ring is drawn around the print, following its tilt (`.print-focus` in `PrintTile.vue`). The hidden face is `inert`. The back shows the costume name with non-breaking spaces turned into spaces (the sheet text can carry them, and they stop it wrapping). In the night theme the front's glow and dots are dimmed (`--glow`, `--dot`).
Arrow keys, a horizontal swipe and the ‹ › tapes step through the shown results. The tapes and the "n of N" line are `components/ViewerFooter.vue`, shared with Database. A failed first read shows a plain line, the
raw error in small text and a Try again tape.

### Detail: Banner playbill

Banners (`pages/BannersPage.vue`, `/gacha/banners`): the `comingUp` list of `nikke` entries
(`services/banner/banners.ts`: banners whose `end` is not before today's game day (`useToday`), running first,
then by start), set as a Paperback playbill: a Refresh tape by the title, then "Now showing" (live)
and "Coming soon" (announced). Each banner is a contents line: a `.photo-sticker` print
(`nikkeIcon(resourceId)`, tilted by its id; missing art is a dashed slot with the initial) with a
roman act numeral on a pastel `.count-sticker` on its corner, numbered on across both sections, the
name in bold, dotted leaders to the day it ends (live) or starts (announced), and `bannerTag` under
it ("ends in N days", "ends tomorrow", "last day today", "starts tomorrow", "starts in N days",
announced ones adding "until" their end; a day or less left gets the wavy ink underline). When every live banner shares one window, a pencilled
remark names it once ("Dec 3 → Dec 23, all three"). Nothing announced leaves the next act blank,
"to be announced", with the remark "the calendar updates on patch day"; nothing live says "nothing
running right now". `bannersStore` loads `banners.json` only (no sheet read, no costumes: the site's
file has none); it never touches the Event lock. The
page says that it is reading, or that the read failed (a missing file too) with "Try again", and a failed Refresh keeps the banners on
show. Event and Extra read through `readBanners`, which takes any failure as no banners.

### Public surface

| Page                                                | Store          | Reads                                                            |
| --------------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| Costumes (`pages/CostumesPage.vue`)                 | `costumeStore` | the costume database tab (`services/costume/costumeDatabase.ts`) |
| Banners (`pages/BannersPage.vue`, `/gacha/banners`) | `bannersStore` | `banners.json` only                                              |

### Other rules

- Shared with the Database page (`ui-database/spec.md`): `components/FlipCard.vue` (the viewer's card; a page with more
  around it sets `--flip-reserve`, the screen height the card leaves free), `components/PrintTile.vue` (tilted print, dashed slot with a
  fallback text, corner sticker slot), `components/PrintViewer.vue` (the dialog shell: backdrop, lift-in, tap
  beside `.viewer-keep` content closes, `step` events from arrows and swipe; it listens for the keys on the window, since a
  control that goes `inert` or `disabled` drops the focus out of the dialog; a swipe on a `.viewer-scroll` strip only scrolls it) and `utils/paged.ts` (`usePaged`:
  the 24-at-a-time loading).
