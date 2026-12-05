# UI pages: Costumes and Banners

## Purpose

The Gacha group's two read-only pages, set as Paperback album and playbill (DESIGN.md). Neither
writes to the sheet. The pull forms and Spending are in `ui-gacha.md`. All paths are under `ui/src/`.

## Public surface

| Page | Store | Reads |
| --- | --- | --- |
| Costumes (`pages/Costumes.vue`) | `costumeStore` | the costume database tab (`services/costume/costumeDatabase.ts`) |
| Banners (`pages/Banners.vue`, `/gacha/banners`) | `bannersStore` | `banners.json` only |

## Invariants and rules

- Costumes: reads `A1:I`; `priceUsd` is found by header name (Free = 0 shows a Free sticker, blank or
  text shows none); `releaseDate` is column H, a date serial or typed text. `costumeImage` accepts only
  `character/mi/<name>.webp`. Paperback album: search, the owned count with the total spent, and a
  Refresh tape on a yellow note; then owned costumes sorted by `newestReleaseFirst` (newest release
  first, undated last, equal dates keep newest-id first) and grouped by `byReleaseMonth` under a
  running head per month ("NOVEMBER 2026 · 3", "Undated"). The sort runs before the 24-at-a-time
  slice, so a later batch never holds a newer costume. Each costume is a 2:3 `.photo-sticker` print in
  two columns (the even one dropped), tilted by `stickerStyle(costumeId)` so a print keeps its tilt
  under search. Tapping a print opens a native `<dialog>` with the whole 1:2 art and its date, grade,
  source and price on a yellow note; tap, Esc or the Close tape put it back.
- Banners (`pages/Banners.vue`, `/gacha/banners`): the `comingUp` list of `nikke` entries
  (`services/banner/banners.ts`: banners whose `end` is not before today's game day, running first,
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
  file has none); it never touches the Event lock, and a missing `banners.json` is both empty states.
