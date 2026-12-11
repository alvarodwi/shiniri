---
name: Shiniri
description: "A paperback full of sticky notes for logging NIKKE progress: serif pages (sepia after dark), field groups on pastel notes, every image a die-cut sticker or a photo print at its own tilt, and one vermilion Save."
colors:
  page: "#f7f3ea"
  page-night: "#1e1a16"
  ink: "#2a241e"
  ink-night: "#e8dcc6"
  pencil: "#6f6250"
  pencil-night: "#a3957f"
  rule: "#ddd3c2"
  rule-night: "#3a322a"
  line: "#958468"
  line-night: "#76674f"
  seal: "#c23a24"
  seal-text: "#fff6e6"
  seal-night: "#dc6a50"
  seal-night-text: "#1e1a16"
  note-ink: "#231e18"
  note-yellow: "#f4dc7a"
  note-pink: "#f2b8c6"
  note-mint: "#a9d8c4"
  note-blue: "#b9cdf0"
  note-apricot: "#f6c79a"
  note-yellow-night: "#c9b46a"
  note-pink-night: "#c99aa6"
  note-mint-night: "#9fc2b0"
  note-blue-night: "#9fb0cc"
  note-apricot-night: "#c9a07a"
  ruby: "#8a7a62"
  ruby-night: "#b39a76"
  error: "#b3301c"
  error-night: "#ff9078"
  error-note: "#8f1f0e"
  well: "#ebe4d6"
  well-night: "#2a241e"
typography:
  chapter:
    fontFamily: "Zen Old Mincho, Literata, serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.2
  wordmark:
    fontFamily: "Literata, serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "Literata, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Literata, serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.4
  running-head:
    fontFamily: "Literata, serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.14em"
  hand:
    fontFamily: "Klee One, Literata, serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
rounded:
  none: "0px"
  tap: "3px"
  seal: "6px"
  avatar: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-seal:
    backgroundColor: "{colors.seal}"
    textColor: "{colors.seal-text}"
    rounded: "{rounded.seal}"
    height: "48px"
  button-seal-night:
    backgroundColor: "{colors.seal-night}"
    textColor: "{colors.seal-night-text}"
    rounded: "{rounded.seal}"
    height: "48px"
  tap:
    textColor: "{colors.ink}"
    rounded: "{rounded.tap}"
    height: "44px"
  tap-picked:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.page}"
    rounded: "{rounded.tap}"
    height: "44px"
  note-yellow:
    backgroundColor: "{colors.note-yellow}"
    textColor: "{colors.note-ink}"
    padding: "10px 12px 12px"
  input:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tap}"
    height: "44px"
  avatar:
    width: "54px"
    treatment: "die-cut head sticker (yan-head.webp), keyline, -9deg"
---

# Design System: Shiniri

## Overview

**Creative North Star: "The Annotated Paperback"**

Every page of Shiniri is a page of a pocket paperback (a bunko) that the owner keeps marking up: a running head and a chapter title in mincho, field groups written on pastel sticky notes pressed onto the page, and the game's art stuck all over it as die-cut stickers, each at its own careless angle. Light mode is a cream page; dark mode is the same book read at night, warm sepia rather than black. Every save is one vermilion button.

It replaces "The Storefront" (Nov 2026). The owner reads novels on a phone and always picks the serif option, so the whole app is set in serif, body text included. The sticky notes came from a kakeibo attempt that was dropped because ruled lines need too much spacing work: notes give the handmade feel without lines to fit.

The app is still an Operate surface: one column, labels above inputs, 44px targets, a Save bar pinned to the bottom. The world enters through type, palette, the notes and the stickers, never through the controls: taps, inputs, checkboxes and selects stay ordinary and upright.

Yan is a binding brand commitment (PRODUCT.md), and she has exactly two places: the toolbar avatar and the sign-in screen (Facts let her go in December 2026). Inner pages go without her.

**Key Characteristics:**
- Serif everywhere: Literata for everything people read and type, Zen Old Mincho for chapter titles, Klee One only for handwritten margin notes.
- Cream page by day, sepia page by night; ink and pencil tones, no greys.
- Field groups sit on pastel sticky notes with a slight tilt and a soft shadow; night mode dims the pastels.
- Every transparent image with a whole outline (bosses, gear, items, Yan) is a die-cut sticker with a white keyline, its own tilt and offset, spilling past its tile; a cropped NIKKE portrait or costume is a photo print at a fifth of that tilt.
- Controls stay upright and ordinary; a picked word or number gets a hand-drawn pencil mark, a picked icon peels up as a sticker.
- One vermilion Save per screen.
- Phone-first single column, `max-w-xl` centered. From 768px it is a book lying on the `--desk` (#e6ddcb, night #15120f): 40px of desk above it, three page edges stepping out to the bottom right in `box-shadow` with a soft drop shadow, note-yellow and note-mint washi tape across the top corners (`.book::before/::after`, 60% opacity at night, never over a control), and a woven note-pink ribbon peeking out of the top edge (`.book-ribbon`). Nothing else sits on the desk.

## Colors

Two page colours, ink and pencil, five note pastels, one seal. Every colour has a day and a night value.

### Primary
- **Vermilion Seal** (#c23a24, text #fff6e6; night #dc6a50, text #1e1a16): Save, sign-in, and the caret. Nothing else.

### Notes
- **Yellow** (#f4dc7a / night #c9b46a), **Pink** (#f2b8c6 / #c99aa6), **Mint** (#a9d8c4 / #9fc2b0), **Blue** (#b9cdf0 / #9fb0cc), **Apricot** (#f6c79a / #c9a07a). Night values are the same hues pulled down so they don't glare on the sepia page.
- **Note Ink** (#231e18): all text, borders and picked fills on a note, in both themes. A note is always light paper with dark ink, even at night.
- A page uses its notes in a fixed order (yellow, pink, mint, blue, apricot), so the same field group keeps its colour every visit. The last-save note is apricot.

### Neutral
- **Page** (#f7f3ea / night #1e1a16): the page, toolbar and Save bar.
- **Ink** (#2a241e / night #e8dcc6): text and picked taps on the page.
- **Pencil** (#6f6250 / night #a3957f): field labels, running heads, inactive nav, hints. Both pass 4.5:1 on their page.
- **Rule** (#ddd3c2 / night #3a322a): hairlines under the toolbar and nav. Never a control's edge.
- **Line** (#958468 / night #76674f, 3:1 on its page): the edge of every tap and input (`rule-ink`). On a note it is note ink at 62%.
- **Ruby** (#8a7a62 / night #b39a76): the small ruby line over a chapter title and ornaments. Large or decorative text only; never a label.
- **Error** (#b3301c / night #ff9078): hint and error text. On a note it deepens to #8f1f0e in both themes so it holds against the pastels.
- **Well** (#ebe4d6 / night #2a241e; faint white on a note): the filled preview well behind a gear or currency preview.

### Named Rules
**The Seal Rule.** Vermilion marks the one primary action. Selection is ink, never vermilion; nav underlines are ink.
**The Note Ink Rule.** Anything on a note uses note ink, in both themes. Do not put page ink or night ink on a pastel.
**The Night Book Rule.** Dark mode is the same book at night: sepia page, cream ink, dimmed pastels. No pure black, no grey, no extra page colour.

## Typography

**Body Font:** Literata (with serif)
**Chapter Font:** Zen Old Mincho (with Literata, serif)
**Hand Font:** Klee One (with Literata, serif)

**Character:** a pocket novel. Literata was drawn for reading on screens and carries labels, inputs and numbers; Zen Old Mincho sets chapter titles and any Japanese (新入り); Klee One is pencil in the margin. All three are self-hosted woff2, subset to Latin plus the Japanese glyphs the app shows.

### Hierarchy
- **Chapter** (Zen Old Mincho 600, 2rem, 1.2): the page title, centered, with an optional ruby line above it in small tracked Literata (`ruby` colour), such as "the third run".
- **Wordmark** (Literata 600, 1.25rem): "Shiniri" in the toolbar.
- **Running head** (Literata 400, 0.75rem, uppercase, +0.14em, pencil): the group name and the date, left and right, above the chapter.
- **Label** (Literata italic 400, 0.9375rem, pencil on the page, note ink on a note): field labels, above their input.
- **Body** (Literata 400, 1rem, 1.5): inputs, taps, text. Inputs never go below 16px.
- **Hand** (Klee One 600, 0.875rem): the last-save note and margin remarks only.

### Named Rules
**The Serif Rule.** Every word is serif. No sans-serif fallback is ever the intended face.
**The Pencil Rule.** Klee One is for remarks the app writes in the margin (last save, Overcore remark, the Level chart's pace, first level and pencilled target, Banners' shared-window and patch-day remarks). Never a label, an input or a button. The Overcore remark (`OvercoreRemark`) is a pencilled blue remark note: "Overcore" small, the joke line larger beneath it.
**The Tabular Rule.** Numbers use tabular lining figures (`tabular-nums lining-nums`), so counts line up.

## Layout

Single column, `max-w-xl` centered, 16px side padding on the page, steps 4, 8, 12, 16 and 24px. From 768px up the column is a book lying on the flat `--desk` (see Overview); phones get the plain page. Desktop is the phone column, not a wider layout.

**Shell, top to bottom:** a 56px toolbar (Yan avatar, wordmark, 新入り in mincho, theme and sign-out buttons) with a rule below; the group nav (Journal, Gacha, Info, Stats; Stats holds Random, Pinned and Report) as text tabs, the active one italic semibold ink; the section nav as text tabs with a 1.5px ink underline on the active one and a rule below. No icons in either nav.

**Page anatomy:** running head, chapter title (with ruby if there is useful context), then field groups. A group of related fields sits on one sticky note; a lone control (a Dropped checkbox) can sit on the page. A pull form always has three notes, even when one holds a single field: yellow says when and what kind (date, type), pink says how much (pulls, spend, opens, copies, with their previews), mint holds the Nikke picker and the notes; the picker is always the last thing before Notes. Spending keeps the same three for every purchase type: yellow date and type, pink both prices and the platform (pencil `box` taps), mint the type's own package fields (SSR, month or package name; none for the monthly pass), Notes and the package-name line, so switching type never changes how many notes there are. The last save shows as a small handwritten apricot note, tilted, near the bottom. The Save bar is fixed to the bottom of the column on the page colour.

Anything `fixed` offsets from the column edge (`right-[max(1rem,calc(50%_-_17rem))]`), never the viewport edge.

### Named Rules
**The Full Row Rule.** Every field that holds a typed or scrolled value (input, select, range, picker button) fills its row; a related pair splits it evenly (`grid grid-cols-2`). A row of taps is not a field: it packs from the left (the Sticker Pick Rule), because its shape is what says "pick one".
**The Upright Control Rule.** Tilt belongs to notes and stickers. A control's own box and its label are never rotated beyond the note's tilt, and a sticker never covers a control or its label.

## Elevation & Depth

Paper on paper. Notes and stickers carry a soft offset shadow (`0 4px 10px`, ink at 20% by day, black at 35% by night); the page, nav and taps are flat. Nothing else casts a shadow, and nothing blurs.

## Shapes

Taps and inputs have a 3px radius and a 1px line border (`--line`). Notes are square-cornered with a faint 12px darker band at the top (the glue strip). Save has a 6px radius. Coins are round; the avatar is not, it is cut to Yan's own outline.

## Components

### Sticky note (`StickyNote`)
- **Use:** `<StickyNote :index="i">` around a field group; `index` picks colour and tilt in page order, `remark` allows the margin tilt. The `.note` class re-points `--ink`, `--pencil`, `--line`, `--field` and `--pick`, so every shortcut inside draws in note ink.
- **Shape:** square corners, padding 10px 12px 12px, a 12px glue strip at the top (black at 5%, 7% at night), the soft shadow.
- **Colour:** one of the five pastels, given by the page in order; text in note ink.
- **Tilt:** between -1° and +1° when it holds controls, up to ±5° for a remark note. Tilts come from a fixed list by position, never `Math.random`, so the page looks the same every visit.
- **Overlap:** notes may overlap only at padded corners; never over a control.

### Sticker (`sticker` utility)
- **Use:** `<img class="sticker" :style="stickerStyle(i)">` from `src/utils/sticker.ts`; it sets `--tilt`, `--dx`, `--dy`. The keyline colour is `--keyline` (white, cream at night).
- **Keyline:** the image's own alpha outlined in white (night: cream #e8dcc6) by four 2px `drop-shadow`s, plus the soft shadow. Use the asset's real contour, never a box or circle.
- **Placement:** each sticker takes its own tilt (-20° to +20°) and offset from a fixed per-index list and may spill past its tile's edge by up to a third of its size. Its tile keeps `overflow: visible`.
- **Small (`sticker-sm`):** an inline currency icon (16-24px) beside its figure gets the same die-cut with a 1px keyline, upright; a 2px keyline swamps an icon that small.
- **Emoji:** an emoji may stand in for missing art as a `sticker` (keyline from its own glyph, fixed tilt): decoration (Outpost's 🎯 by the goal level) or a one-word mark with an `aria-label` (Union Raid's 💀 for a final hit). Controls keep Phosphor icons, which take ink and the night theme.
- **Order:** the label stays upright and above the sticker (`z-index`); the sticker never covers another control.
- **Strays:** a page may scatter one or two loose stickers in the margins or beside a lone control, never over the nav or a field.
- **Cost:** stacked drop-shadows are paint-heavy. Large grids (the Nikke picker, costumes) measure scrolling on the phone; if it stutters, drop the soft shadow layer or use a pre-baked outlined asset for that grid.

### Photo print (`.photo-sticker`)
NIKKE portraits (`nikkeIcon`) are head-and-shoulders crops cut flat at the top and sides, so a die-cut would trace the crop. They are prints instead: `object-fit: cover`, a 2px `--keyline` border, a 2px radius, a small shadow (`0 2px 4px`, black at 25%) and `stickerStyle(i)`'s tilt scaled to a fifth (about ±4° at most), so a row of them stays legible beside controls. `--well` fills the frame while the image loads.
- **Squad (`SquadIcons`):** five 40px prints in a row, 4px apart, tilted by slot. A name with no icon shows as small text in its place, so no squad member is hidden.
- **Picker (`NikkePicker`, `NikkeSheet`):** in the sheet's grid a portrait is a flat `.photo-print` until picked, then peels up; missing art is a dashed `.photo-slot` with the initial.
- **Peel-off (`.photo-peel` in a `.peel-off` button):** a picked print is its own remove button (`Remove {name}`). Its top-right corner is dog-eared: cut away by `clip-path`, with the print's `--keyline` back folded over and shaded toward the fold. The fold is `--peel`, a registered percentage: 20% at rest, 32% on hover and focus, 44% pressed, 220ms ease-out, none under reduced motion. The shadow is a `drop-shadow` on the wrapper so it follows the cut. No separate X tab (it drew a stray line at some desktop zooms), and 📌 means pin, never remove.
- **Bill (Banners):** 64px 3:4 prints cropped toward the face, one per contents line in the margin, tilted by the Nikke's id so a print keeps its tilt whatever else is on the bill.
- **Album (Costumes):** tall 2:3 prints, tilted by the costume's id (below).

**The Print Rule.** Die-cut is for art with a whole outline (bosses, gear, items, Yan); a cropped portrait is a photo print.

### Album (Costumes)
A read-only collection, straight on the paper, sorted by release date.
- **Note:** search, the owned count with the total spent, and a 🔄 Refresh `.btn-tape` on one yellow note.
- **Months:** a centred running head per release month with its count ("NOVEMBER 2026 · 3"), newest first, "Undated" last.
- **Prints:** two columns of 2:3 `.photo-sticker` prints cropped from the top of the 1:2 art, the even column dropped 2.25rem like prints pasted by hand, each tilted by `stickerStyle(costumeId)` so it keeps its tilt under search. Name at 600, costume in italic pencil under it; the price a `.count-sticker` leaning on the print's corner. Hover and focus lift the print. Missing art is a dashed `.photo-slot` with the initial.
- **Viewer:** a tapped print opens a native `<dialog>`: the whole 1:2 print over a graphite backdrop (80%), date, grade, source and price on a yellow note with a Close tape; tap anywhere or Esc closes. The print lifts in once (360ms ease-out, none under reduced motion).

### Playbill (Banners)
A read-only calendar, set as a theatre programme straight on the paper. No notes: the page title with a 🔄 Refresh `.btn-tape` beside it.
- **Parts:** two centred running heads between em dashes, "Now showing" then "Coming soon". When every live banner shares one window, one Klee One remark under the first head names it ("Dec 4 → Dec 18, both").
- **Lines:** each banner a contents line at 1.0625rem: the name in Literata 700, dotted `--line` leaders (2px) on the name's last line, and at the right edge the day it ends (now showing) or starts (coming soon), tabular. Under it one italic pencil line: how long it has left or how soon it opens, plus "· until" its end for an announced one. A day or less left gets the proofreader's wavy ink underline, never vermilion.
- **Prints:** the banner's portrait as a `.photo-sticker` print in a 4rem margin column; missing art is a dashed `.photo-slot` with the initial.
- **Acts:** a roman numeral in Zen Old Mincho 600 on a pastel `.count-sticker` at the print's bottom-right corner, leaning against the tilt. Acts are numbered straight across both parts, and the pastels follow the act (pink, mint, blue, apricot, yellow, then round again).
- **Nothing announced:** the next act is left blank: a dashed `?` slot, its numeral on a dashed page-coloured label, and "to be announced" in italic pencil with leaders to a `?`. A Klee One remark, tilted -3° at the right, says "the calendar updates on patch day". With nothing live, "nothing running right now" in Klee One under the first head.

### Reading (News)
Patch and developer notes from the game's site, set as the book's own text straight on the paper. No notes.
- **Index:** Kind, Year and Month as `box` label taps (months with no note disabled), then the titles as plain lines, kind and date in pencil under each, `--rule` hairlines between.
- **Note:** the title in Zen Old Mincho at 1.5rem, kind and date in pencil; an "In this note" fold for three or more sections. Body in Literata at 1.7 line-height; section heads in Zen Old Mincho 600 at 1.25rem with no rule under them; list markers in pencil, link underlines in ink; `--rule` hairlines only round table cells, images and the game's own dividers. Newer/Older are outlined buttons with no rule above them.
- **Class name:** the rendered article is `.prose`. `.note` is the sticky note (it re-points `--ink` to note ink), so a reading column that borrows it turns dark-on-sepia at night.

### Diary (Log)
The audit log of each spreadsheet, read-only, straight on the paper. No notes, no rules between entries.
- **Head:** "Log" as the page title with 🔄 Refresh on tape at the right; the spreadsheets (Journal, Gacha) as `ChapterTabs` under it, then the Form filter as a full-row select (All forms, then App and CLI groups).
- **Days:** a centred running head per day ("— Wed, 18 Nov 2026 —", en-GB), newest first, 24px above each; a `savedAt` that isn't a date shows as written.
- **Saves:** each a contents line at 1.0625rem: the form in bold, dotted `--line` leaders, the time (HH:MM, tabular) at the right edge; under it the row count and ranges in italic pencil at 0.875rem, breaking anywhere so a long range never overflows. 10px above and below each save.
- **Paging:** older saves load as the end scrolls into view; "Reading…" in pencil while a chunk lands.

### Ledger (Union Raid)
A read-only ranking, straight on the paper, no ruled lines.
- **Season head:** the prev/next carets either side of "Season N" in Zen Old Mincho 600 at 1.6rem, dates and the season summary in pencil under it. The Heatmap reuses it as "Year N" (the `label` prop), stepping one year's grid at a time.
- **Your note:** the owner's line pulled out onto a pink note: "your hard raid" in Klee One, then rank (#N of M), damage, hits, best hit and share of the union's damage as 1.5rem tabular figures under 0.75rem labels, two to a row.
- **Rows:** rank in pencil, name, damage at 600 on the right; under it in pencil, hits as tally marks (ink strokes in fives, the fifth across) and the best hit. The owner's row is bold with "← you" in Klee One.
- **Boss slot:** the boss art as a die-cut in a dashed `--line` slot at 64px (4rem), spanning the name and its sub line and tilted from a fixed list; until art is matched by name, the boss's initial in the mincho (the GearPreview empty state). The weakness is its colour element icon, 16px. A stepped-through record (Solo Raid's past seasons) keys its `StickyNote` index and its 72px (4.5rem) boss slot's tilt on the season, so each season turns up its own pastel and lean; never `Math.random`.
- **Hits (opened row):** one entry per hit, 1.1rem apart: a pastel `.count-sticker` "Day N" (one pastel per raid day, tilted from a fixed list), the boss and level or the member, the full damage at 600 on the right; the squad's prints on the next line, and a final hit as a 💀 emoji sticker at the end of that line, under the damage.
- **Modes:** Normal before Hard, in season order (Normal opens on day 1, Hard follows from day 2).

### Facts and the report (Stats)
The one loud corner of the book. Each category owns a pastel and an emoji (`CATEGORY_LOOK`; the report's sections borrow them as `REPORT_LOOK`).
- **Fact card:** a sticky note in the category's pastel, the emoji as a die-cut emoji sticker on its top-right corner, a running head naming the sheet tab and category, the title in the mincho, chosen filter values as pastel label stickers (an unchosen one a wavy "pick ✏️"), and the answer at 2.5rem in the mincho under a highlighter swipe in another pastel. The page opens on a random fact; there is no idle screen. Pins are small notes on their own page.
- **Sheets (`SheetShell`: Pick a fact, a filter):** a bottom sheet that sizes to its content up to half the screen (55dvh), then scrolls inside, so a short choice never sits over empty paper. Options are `TapGroup` `box` words only, never `glyph` icons, so one choice never mixes icons with words (Tower reads Tribe · Elysion · Missilis · Tetra · Pilgrim). `NikkeSheet` keeps its tall 88dvh sheet: it is the forms' NIKKE picker too, a portrait grid that needs the room.
- **Report:** four figure notes (the figure in the mincho at 2rem, its emoji sticker on the corner) over a grid of section notes. A section page sets each block on a note: rows are contents lines (label on one line, dotted leaders, the figure at the right, its sub-line in italic), a share is a pastel tape strip edged in note ink, and the total sits under the same highlighter swipe.

### Chapter tabs (`ChapterTabs`)
The sub-pages of one page (Outpost's Resource gen / Level-up sim, Raid's Solo / Union, the six Pulls forms, Log's spreadsheets, Recap's Journal / Gacha) are chapters, listed as a contents line under the running head: bare names in 0.9375rem Literata, centred, 16px apart, split evenly over two centred lines when they don't fit (Pulls goes three over three at phone width, never five over one). The split is measured (`useResizeObserver` sums the tab widths), not `text-wrap: balance`, which some phone browsers ignore. Unpicked names in ink at 72%; the open chapter in ink at 600 with a hand-drawn pencil underline (1.6px, drawn in over 420ms, none under reduced motion). No boxes, no rule across the page, never vermilion. They are tabs, not a `TapGroup`: `role="tablist"`, the open tab alone in the tab order, arrows step round and Home/End jump (each step picks, and the page may refuse it for unsaved input). Tab ids are `<id>-tab-<value>`, panels `<id>-panel-<value>`. 44px tall.

### Taps (`TapGroup`)
One shared component for every row of choices. On the page: line border, transparent fill. On a note the same shortcuts pick up note ink, because `.note` re-points the variables. Picked: fills with ink (note ink on a note) and flips the text to the page colour. 44px tall. Art taps put a sticker above the label.

**Paper variants** (`box`, `underline`, `glyph`; CSS `.tap-pencil` in `app.css`): no border or fill until picked; unpicked words (`.tap-word`) in full ink, unpicked glyph and numeral taps in ink at 88%. `box` and `glyph` pack tight from the left (`flex-wrap`, 4px gaps), or into `cols` auto-width columns (News months), so a row reads as taps, not decoration spread across the note. A packed row shares its label's line whenever it fits beside it (`flex flex-wrap items-center gap-x-3` round the label and the group) and drops under the label when it doesn't, so a short row never leaves a line to its label alone: Anomaly's modules and the gear picker's slot and class sit inline on a phone, the manufacturer's five glyphs drop below.
- `box` (`.tap-label-cell`, `.tap-label`): 0.9375rem words or tabular numerals in a 44px minimum hit area. The picked one is stuck on as an ink label sticker: `--pick` fill, `--pick-ink` text (note ink and cream on a note, cream with page-dark text on the night page), 2px keyline edge, 3px radius, a 0 3px 4px paper shadow, lifted 1px and tilted by `stickerStyle(i)` at a fifth (about ±3°), easing in over 200ms (instant under reduced motion). The label's border is there but clear until picked, so a pick never shifts the row. For names, years and short counts alike (Anomaly modules and boss, News filters). Words stay whole (Anomaly's bosses use their full names, Mirror Container included, and wrap to a second line on a phone rather than shortening).
- `underline`: the same words, 16px apart, with the Chapter tabs' pencil underline under the picked one instead of a box. For a short pair riding a label line, where a box has no room round it (Solo Raid's Top % / Place beside Rank).
- `glyph` (`.tap-glyph-cell`): game icons (white art) at 28px in cells 44px wide and 52px tall, each a die-cut sticker lying flat (1.5px keyline from its alpha, no shadow) at 50% opacity, 80% on hover; inverted to ink on paper and on notes. On the night page they stay bare cream with no keyline (cream on cream only fattened the glyph into a blob). The picked one comes to full ink and peels up as an ink glyph sticker (`.glyph-sticker`: the keyline plus the soft shadow, the same as the GearPreview badges), scaled 1.2 and tilted and offset by its index via `stickerStyle(i)`, easing in over 240ms (instant under reduced motion). For gear manufacturer and class and NikkeSheet's filters. A coloured icon (`color`, Solo Raid's elements) keeps its colour: the same keyline and fade, and the picked one gets the lift and tilt without inking.

**The Sticker Pick Rule.** A picked choice is stuck on, never boxed: `TapGroup` `box` turns the picked word or numeral into a small ink label sticker (keyline edge, paper shadow, a slight tilt by index; cream on the night page), and `glyph` sets every icon as a faded die-cut sticker lying flat and peels the picked one up in full ink, like the GearPreview badges. Both pack tight from the left (or into `cols` columns) instead of spreading across the row, so they read as taps. `underline` keeps a pencil underline for a short pair on a label line. A pick is ink, never vermilion, and never the cream paper of a tape action. Prefer these over the boxed ink-fill taps when refactoring a text, number or icon choice; only the `chip` filter rows stay boxed for now. NikkeSheet's attribute filters sit behind one `Filters` toggle under the search (pencil underline when open, a superscript counting every pick); open, all five attributes (Maker · Burst · Class · Element · Weapon) show at once as labelled `glyph` rows on a yellow note (note ink keeps the glyphs legible at night, and every element colour reads on yellow) that scrolls away with the grid, because seeing every attribute beats hunting through tabs. Its Clear filters tape sits at the far end of the toggle line, never beside the portraits. Switching sub-pages is not a choice: that is Chapter tabs, marked with a pencil underline. A form's type field (a fixed list of sheet strings: banner type, mold, exchange source, extra type, purchase type) is a native select that starts on its first entry, not a row of taps; taps stay for short choices read at a glance (Normal / Perfect, Anomaly modules and bosses).

### Gear piece (`GearPicker`, `GearPreview`)
- **Picker:** a 64px preview heads it, with the picker's label in italic pencil (led by the card's `#n`, passed in the default slot, on Gear) and the piece's name in 600 under it, or "Pick the slot, manufacturer and class." while halves are missing. Below, labelled rows: Slot (`box`, hidden when the boss fixes it), Manufacturer and Class (`glyph`), each label on its row's line when the row fits beside it. 4px between rows. The preview never takes a margin beside the rows: five manufacturer glyphs need the full width of a phone note.
- **Preview, empty:** a 2px dashed `--rule` square with a 3px radius: the spot the sticker goes.
- **Preview, picked:** no well, no border. The gear art is a die-cut `sticker` straight on the paper, tilted by slot so a piece always sits the same way, right-aligned (68% of the tile) to clear the badge column. Manufacturer and class sit down the left edge as `.glyph-sticker` badges (25% of the tile, at -8° and 6°), sized with `object-contain` so tall marks (Missilis) fit.
- **Stack (Equip):** with `count`, a yellow label sticker (`.count-sticker`: keyline edge, paper shadow, note ink, tilted) at the bottom-right corner.
- **Glyph (display icon):** a game icon that is shown, not picked (Equip's manufacturer and class, the Gear picker's locked manufacturer), is a 24px `.glyph-sticker` tilted half of `stickerStyle(index)`, so neighbouring icons sit at different angles. Never flat ink and never the old graphite tile.
- **Attribute chip (Database):** a white game glyph (manufacturer, class, weapon) sits on a pointy-top hexagon in keyline and sepia, the shape of the coloured element and burst hexes. The rim is a percentage of the box, so a chip and a coloured hex match at every size; never a circle, never a fixed-pixel ring.
- **Worn / haul (Equip):** one `StickyNote` per manufacturer, rendered as an open `<details>` (the page's first section): the summary holds its Glyph, name and worn / haul totals, plus the over-worn cells named on a second line (folded only); a class × slot grid with glyph-only class rows, no ruled lines and italic pencil slot names. Unused tiles carry a class and slot caption, and the Unused section folds past 12 tiles. Worn over haul is marked like a proofreader would, a bold wavy ink underline (`.eq-over`), never vermilion, so it holds on every note.
- Never a frosted or white well behind the art.

### Chart (`LevelChart`)
Straight on the paper: no frame, no gridlines, no axis rules; only the first and last dates under it in pencil.
- **Ink line:** the logged history as two ink strokes (2.25px, and a 1px one at 45% a hair off it), each segment nudged by a fixed wobble list so it reads hand-drawn and never shifts between renders. A small ink dot per logged day, a larger one on the last; dots are HTML so the stretched viewBox cannot squash them.
- **Pencil preview:** while the form can save, a dashed pencil line (`--pencil`, 1.5px) runs from the last ink point to the target on the form's date, ending in a dashed ring and the target in Klee One with a question mark ("785?"). It fades in per new target, skipped under reduced motion. When nothing can be saved, the last level is pencilled beside the last dot instead.
- **First level:** the starting level pencilled in Klee One above the first dot, so the line reads from a number to a number.
- **Caption:** "Level over time", with the daily pace pencilled on the right; the pace goes while a target is pencilled, since the dashed tick is steeper than it.
- **Form beside it:** the Level note has no typed level box. The +5 to +20 `box` chips under "Levels gained" are the only control (a number box appears only when nothing is logged yet), and the date is a quiet "Logged for 10 Dec 2026. Change" line that opens the field on a tap, or on its own when invalid, with the dashed error border. The pencil tick is the preview of what Save writes.
- No remarks on the curve itself: month gains crowded the line on a phone and were taken out.

### Answer note (Outpost `LevelUpSim`)
One note answers "can I reach this level?", goal first.
- **Head:** "Level" at 1.5rem and the goal at 3rem in Zen Old Mincho 600 on one baseline, a 🎯 emoji sticker at the far right. Under it the verdict in Literata 700 at 1.125rem ("Short on all three.", "Short on Battle Data.", "You have enough."); a shortfall gets a 1.5px wavy ink underline, as Equip's "unlogged".
- **Reach:** where spending everything stops, in two plain body lines: where ("What you have now leaves you at level 803.") and why ("Battle Data runs out first."), the resource name unbroken. Not pencil: under a bold head it read as a stray.
- **Rows:** only short resources: currency label and the missing amount (600), then the crate sticker with "≈ 280 1H boxes". Covered resources share one pencil line. No error colour; the verdict carries it.
- **Working:** a "Show the working" fold with a Need / have table.

### Tape action (`.btn-tape`)
A secondary action on a note (open a picker, a one-tap shortcut) is a strip of paper tape torn at both ends: `--tape` at 88% with a soft sheen (white `--keyline` on a note, `--note-yellow` washi on the bare day page, where white vanishes into the cream, and cream `--keyline` on the night page), a ragged `clip-path` on both short edges, note ink at 15px/600 in both themes, 44px tall, tilted -0.6° (+0.5° for a second strip beside it), nudged down 1px on press. Its icon is an emoji worn as a small sticker (`.tape-emoji`, 1px keyline and a soft shadow), tilted, never a Phosphor glyph: 🎴 Pick Nikke, 📌 the rate-up, 🎟️ All tix / 💎 All gems in `PullSpend`, 🗑️ Clear all and 🧹 Clear filters in `NikkeSheet`, 🔄 Refresh on Costumes, Banners and Log, 🎲 Random and 👈 Categories in the Stats sheets, 📅 Use these dates in the date range. A shortcut that undoes itself names what the next tap does (All tix, then All gems) rather than showing a pressed state. Disabled tape fades to 45%.

### After-this-save tally (`SideEffectPreview`)
One block per form, on the note that holds the amount, under an "After this save" field label: per balance a line of label (with its currency sticker), before → after in tabular semibold, and an italic "· {n} pulls ready" when a step is ready (semibold once this save crosses one). Only a row this save changes gets a bar, under it on `.step-track`: a dotted pencil track (`--line` dots every 7px) ending in a 1.5px ink tick. The bar's scale follows the direction (`balanceTrack` in `services/mileage/mileage.ts`). A spend is measured against what the balance had: what is left is a 3px pencil stroke, what this save spends a 50% hatch at the right end, so 1 pull hatches a sliver and 91 hatch nearly all. A gain is measured inside the step it lands in, toward the next spark or pull: what was there in pencil, what this save adds in 3px ink; crossing a step starts again from 0 and the ready count turns semibold. A gain with a step of 1, an unchanged row and a negative balance have no bar (the last gets its warning). The "since Profile {date}" remark prints once, in Klee One at 13px, tilted -1.5°, naming the rows only when their snapshot dates differ. Currency icons in running text (PullSpend's hint and total) wear `.sticker-sm`.

### Warnings on a note
A heads-up (a balance running short, Exchange's Overcore copies) is a plain line in the note's ink led by a ⚠️ `.emoji-sticker` tilted -8°, never a bordered box or a Phosphor glyph. A count that needs the eye gets the proofreader's wavy ink underline, with relaxed leading so the wave clears the next line. Vermilion stays off it.

### Inputs
`input-line`: `--field` fill (the page; faint white on a note), 1px line border, 3px radius, 44px, 16px text. Focus is the shared 2px offset outline in ink. A select is the same `input-line`, full row, with the browser's own arrow and the sheet's verbatim strings as options. Options can't hold images, so where the picked option has an icon (exchange source currency), a 24px icon sits inside the field at the left (`pl-10`), decorative, showing the current pick. Errors show below the note, on the page, in the error colour, linked by `aria-describedby`.

A range is a pencilled ruler (`.ruler`, Anomaly's Stage): the native input keeps drag and keys, its track a 1.5px `--line` hairline, its thumb a 16 × 26px ink tab sticker (`--pick` fill, 2px keyline, the paper shadow, -4°), and `.ruler-marks` under it set a 6px tick and a tabular numeral at every step, the current one bold ink and the rest pencil, so the label carries no value of its own.

### Save
Full width, 48px, 6px radius, seal fill, Literata 600 at 1.125rem. 2px seal border. Press nudges it 1px down. Disabled, it is the seal not yet stamped: a dashed seal outline with seal text on the page, no fill (a 45% fill sank into the night page). The saved confirmation is the last-save note updating, with a short stick-on animation (scale from 1.04 and settle), skipped under reduced motion.

### Toolbar and Yan
- **Avatar:** `yan-head.webp`, a die-cut head sticker (braid loops, ribbons and grin cut from `yan-default.webp`'s own alpha, a curved cut under the chin), 54px wide with the `sticker` keyline, tilted -9° and nudged -2px/+1px (`.toolbar-yan` in `app.css`). It stays inside the 56px toolbar row so it never covers the nav. Decorative (`alt=""`). Never a circle crop on a grey well: that reads as a generic chat avatar.
- **Sign-in:** `yan-burst-smile.webp` oversized (145% of the column) and bleeding off the left edge at -8°, slapped on with a 560ms tilt-and-settle entrance (skipped under reduced motion). Below it, "Welcome," in italic Literata 1.5rem, pencil, then 「新入り」 in mincho at display size (`clamp(4rem, 21vw, 6rem)`, 600) with the opening bracket hung and "rookie" as ruby in Literata, then the Save-style Enter button (`.signin*` in `app.css`).
- Nowhere else.

## Implementation

Colours live as CSS variables in `ui/src/styles/app.css` (`--page`, `--ink`, `--pencil`, `--rule`, `--line`, `--field`, `--seal`, `--seal-text`, `--ruby`, `--err`, `--note-*`, `--keyline`, `--paper-shadow`), with night values under `:root.dark`. `uno.config.ts` shortcuts read them. Legacy names kept so unconverted pages still render: `--gold` and `--pick` now draw in ink, `bg-glass` / `bg-graphite` are fixed cream and sepia, `.coin` is a pencil ring, `font-shop` is Zen Old Mincho. A page conversion should drop coins, `text-gold` emphasis and per-field icons in favour of notes and stickers.

## Do's and Don'ts

### Do:
- **Do** set every word in serif: Literata, Zen Old Mincho for chapters, Klee One for margin remarks only.
- **Do** put related fields on one sticky note and give every transparent image the sticker treatment with its own tilt.
- **Do** use `TapGroup`, `StickyNote` and the `sticker` utility, and the theme shortcuts from `uno.config.ts`.
- **Do** stick a picked word or number on as an ink label (`TapGroup` `box`) rather than filling a boxed tap.
- **Do** make a form's type field a full-row select starting on its first entry, and give every pull form and Spending its three notes (when, how much, Nikke or package + notes).
- **Do** keep touch targets at 44px or more and Save at 48px.
- **Do** let a short tap row share its label's line; set a range as a pencilled ruler with an ink tab thumb and numerals under its ticks.
- **Do** check every colour on both the cream page and the sepia page, and on its note.
- **Do** honor `prefers-reduced-motion`.
- **Do** show a NIKKE portrait as a photo print (`.photo-sticker`), not a die-cut; die-cut is for art with a whole outline.
- **Do** count small tallies as pencil tally marks and tag a day with a pastel label sticker, one pastel per day.
- **Do** make a secondary action a tape strip (`.btn-tape`) with an emoji sticker, never the seal; on the bare day page it is yellow washi, never white on cream.
- **Do** gather what a save does to unseen balances into one "After this save" tally with a kept / gained / spent step track and one pencilled "since Profile" remark.
- **Do** lead a warning line with a ⚠️ emoji sticker and wavy-underline the count; no boxes.
- **Do** let a picked print peel back off: the whole print is the remove button, its corner dog-eared; no separate X.
- **Do** draw a chart straight on the paper in hand-inked lines, what the form will save as a dashed pencil line.
- **Do** answer a calculator goal first on one note: the goal in the mincho, a bold verdict, then only the short rows.
- **Do** show a collection as an album of photo prints under a running head per month, a tapped print lifting into a native dialog.
- **Do** set a history as a diary (Log): a running head per day, each save a contents line with dotted leaders to the time, rows and ranges in pencil under it.
- **Do** set a read-only calendar as a playbill: contents lines with dotted leaders, a print in the margin, a roman act numeral on a pastel label.
- **Do** lay out a read-only ranking as a ledger on the paper, the owner's figures on their own note.
- **Do** let Facts and the report be the loud pages: a pastel and an emoji per category, the card a note with its emoji sticker, the answer or total under a highlighter swipe.
- **Do** keep every element inside the column on desktop; `fixed` offsets from the column edge.
- Do gloss game terms with `GlossText`: a dotted underline that inherits the case, tracking and size of the label around it (a button must say so with `inherit`, or an uppercase `running-head` loses its caps), and a tap note that resets to normal-case sentence text at `w-64`, capped to the viewport. Where the label sits in a half-width note, the note fills the label's own width so it never reaches the card edge.

### Don't:
- **Don't** use a sans-serif face anywhere.
- **Don't** draw ruled lines across the page or notes; no per-line ruling.
- **Don't** rotate a control or its label beyond its note's tilt, or let a sticker cover one.
- **Don't** use vermilion for selection, underlines or decoration, or on more than one action per screen.
- **Don't** put Yan on inner pages; her places are the toolbar and sign-in.
- **Don't** pick tilts at random at runtime; use the fixed lists.
- **Don't** list logged history on form pages; that belongs to a future dashboard.
