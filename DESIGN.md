---
name: Shiniri
description: 'A paperback full of sticky notes for logging NIKKE progress: serif pages (sepia after dark), field groups on pastel notes, every image a die-cut sticker or a photo print at its own tilt, and one vermilion Save.'
colors:
  page: '#f7f3ea'
  page-night: '#1e1a16'
  ink: '#2a241e'
  ink-night: '#e8dcc6'
  pencil: '#6f6250'
  pencil-night: '#a3957f'
  rule: '#ddd3c2'
  rule-night: '#3a322a'
  line: '#958468'
  line-night: '#76674f'
  seal: '#c23a24'
  seal-text: '#fff6e6'
  seal-night: '#dc6a50'
  seal-night-text: '#1e1a16'
  note-ink: '#231e18'
  note-yellow: '#f4dc7a'
  note-pink: '#f2b8c6'
  note-mint: '#a9d8c4'
  note-blue: '#b9cdf0'
  note-apricot: '#f6c79a'
  note-yellow-night: '#c9b46a'
  note-pink-night: '#c99aa6'
  note-mint-night: '#9fc2b0'
  note-blue-night: '#9fb0cc'
  note-apricot-night: '#c9a07a'
  ruby: '#7a6b55'
  desk: '#e6ddcb'
  desk-night: '#15120f'
  ruby-night: '#b39a76'
  error: '#b3301c'
  error-night: '#ff9078'
  error-note: '#8f1f0e'
  well: '#ebe4d6'
  well-night: '#2a241e'
typography:
  chapter:
    fontFamily: 'Zen Old Mincho, Literata, serif'
    fontSize: '2rem'
    fontWeight: 600
    lineHeight: 1.2
  wordmark:
    fontFamily: 'Literata, serif'
    fontSize: '1.25rem'
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: 'Literata, serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Literata, serif'
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: 1.4
  running-head:
    fontFamily: 'Literata, serif'
    fontSize: '0.75rem'
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: '0.14em'
  hand:
    fontFamily: 'Klee One, Literata, serif'
    fontSize: '0.875rem'
    fontWeight: 600
    lineHeight: 1.35
rounded:
  none: '0px'
  tap: '3px'
  seal: '6px'
  avatar: '9999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-seal:
    backgroundColor: '{colors.seal}'
    textColor: '{colors.seal-text}'
    rounded: '{rounded.seal}'
    height: '48px'
  button-seal-night:
    backgroundColor: '{colors.seal-night}'
    textColor: '{colors.seal-night-text}'
    rounded: '{rounded.seal}'
    height: '48px'
  button-seal-disabled:
    backgroundColor: 'transparent'
    textColor: '{colors.seal}'
    rounded: '{rounded.seal}'
    height: '48px'
  tap:
    textColor: '{colors.ink}'
    rounded: '{rounded.tap}'
    height: '44px'
  tap-picked:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.page}'
    rounded: '{rounded.tap}'
    height: '44px'
  note-yellow:
    backgroundColor: '{colors.note-yellow}'
    textColor: '{colors.note-ink}'
    padding: '10px 12px 12px'
  input:
    backgroundColor: '{colors.page}'
    textColor: '{colors.ink}'
    rounded: '{rounded.tap}'
    height: '44px'
  avatar:
    width: '54px'
    treatment: 'die-cut head sticker (yan-head.webp), keyline, -9deg'
---

# Design System: Shiniri

<!-- impeccable:design-map -->

Name: Shiniri
Colors: primary: seal #c23a24 (night #dc6a50); neutral: page #f7f3ea (night #1e1a16), ink #2a241e (night #e8dcc6), pencil #6f6250 (night #a3957f); notes: yellow #f4dc7a, pink #f2b8c6, mint #a9d8c4, blue #b9cdf0, apricot #f6c79a, dimmed at night; note ink #231e18 (+more in the sidecar)
Fonts: Literata (body, label, wordmark, running head); Zen Old Mincho (chapter titles, Japanese); Klee One (handwritten margin remarks only)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 24px
Radius: none 0px, tap 3px, seal 6px, avatar 9999px
North Star: "The Annotated Paperback"
Rules:

- The Seal Rule. Vermilion marks the one primary action; selection and underlines are ink. A disabled seal is its dashed vermilion outline on the page, not yet stamped, never a faded fill.
- The Note Ink Rule. Anything on a sticky note uses note ink #231e18, in both themes.
- The Night Book Rule. Dark mode is the same book at night: sepia page, cream ink, dimmed pastels; no black, no grey.
- The Serif Rule. Every word is serif.
- The Pencil Rule. Klee One only for remarks the app writes in the margin (last save, Overcore remark, the Level chart's pencilled pace, first level and target, Banners' window and patch-day remarks, Union Raid's "finished by" line). What the owner typed, such as a logged note, stays in the body face.
- The Tabular Rule. Numbers use tabular lining figures.
- The Ledger Rule. On the Recap page (`/stats/recap`, its Journal and Gacha tabs set as `ChapterTabs`) the change is the loudest thing on its line: Zen Old Mincho at 2.25rem (1.25rem when the numeral alone is longer than 7 characters; a unit such as "floors" sits small beside it and never shrinks it, changes of 8+ digits go short as "+12.2M", negatives take a true minus), in a figure column every row of a section shares so the label and "now X" keep one left edge. Above the sections a 6rem headline counts a real quantity: tower floors climbed across all five towers on Journal, pulls on Gacha, counting up once when a note is pressed on (static under reduced motion). One span (Week or Month) drives both tabs, and rows carry no ruled lines. Game art there is a 3.5rem sticker overhanging the note edge by 14px (an inked glyph 2.5rem, so it never outweighs the figure), a Sticker Pick-style keyline on colour art; a label never runs under it. Both tabs share one row (`RecapLine`); the Gacha tab's currencies and molds and the Journal's recycle consoles are colour art, only tower rows keep the inked corp glyph, and section titles never carry an icon. This is the one page where numerals outrank labels; forms keep labels first.
- The Full Row Rule. Every field that holds a typed or scrolled value (input, select, range, picker button) fills its row; a related pair splits it evenly. A row of taps is not a field: it packs from the left (the Sticker Pick Rule), because its shape is what says "pick one".
- The Upright Control Rule. Tilt belongs to notes (±1° when holding controls, ±5° for remarks) and stickers (±20°); a sticker never covers a control or its label.
- The Sticker Pick Rule. A picked choice is stuck on, never boxed: `TapGroup` `box` turns the picked word or numeral into a small ink label sticker (keyline edge, paper shadow, a slight tilt by index; cream on the night page), and `glyph` sets every icon as a faded die-cut sticker lying flat and peels the picked one up in full ink, like the GearPreview badges. Both pack tight from the left (or into `cols` columns) instead of spreading across the row, so they read as taps. `underline` keeps a pencil underline for a short pair on a label line. A pick is ink, never vermilion, and never the cream paper of a tape action. NikkeSheet's attribute filters sit behind one `Filters` toggle under the search (pencil underline when open, a superscript counting every pick); open, all five attributes (Maker · Burst · Class · Element · Weapon) show at once as labelled `glyph` rows on a yellow note (note ink keeps the glyphs legible at night, and every element colour reads on yellow) that scrolls away with the grid, because seeing every attribute beats hunting through tabs. Its Clear filters tape sits at the far end of the toggle line, never beside the portraits. Sub-pages are `ChapterTabs`, a centred contents line with a pencil underline on the open chapter. A form's type field (a fixed list of sheet strings: banner type, mold, exchange source, extra type, purchase type) is a native select that starts on its first entry (purchase type alone starts on a disabled "Pick a type", because Monthly Pass needs nothing else and would make a full row from no input), not a row of taps; taps stay for short choices read at a glance (Normal / Perfect, Anomaly modules and bosses).
  Don't:
- Don't use a sans-serif face anywhere.
- Don't draw ruled lines across the page or notes.
- Don't rotate a control beyond its note's tilt, or let a sticker cover one.
- Don't use vermilion for selection, underlines, decoration, or on more than one action per screen.
- Don't put Yan on inner pages; her places are the toolbar avatar and sign-in.
- Do let Facts be the loud page: each category owns a pastel and an emoji (`CATEGORY_LOOK`), the card is that note with the emoji sticker on its corner, filter values are pastel `.count-sticker` labels, and the answer sits in the mincho under a highlighter swipe in another pastel. The page opens on a random fact; there is no idle screen. Its Pick a fact and filter sheets size to their content up to half the screen (55dvh), then scroll, and list options as `box` words only, never glyphs (`NikkeSheet` stays tall). The Stats report follows suit (`REPORT_LOOK`): overview figures and section links as pastel notes with emoji (the links in three columns under a hairline "Sections" rule, sticker over title), a section's blocks as notes of contents lines with dotted leaders, shares as pastel tape strips edged in note ink, and the total under a highlighter swipe.
- Don't pick tilts at random at runtime; use fixed per-index lists.
- Don't list logged history on form pages; that belongs to a future dashboard.
  Do:
- Do put related fields on one `StickyNote` (pastels in page order: yellow, pink, mint, blue, apricot; the last-save note is apricot).
- Do keep the seal full width and the same size on every form (ADR 0021); the disabled reason or "N of M ready" jump link is `SaveButton`'s `hint`, a line above it, never beside it. Any Undo (a remove, a source switch) as a quiet line inside it, lapsing on the next edit or after 8 s, never floating over the form. A card's remove sits top-right whether open or folded; the first card is cleared, not removed.
- Do give every pull form and Spending three notes, even for a single field: yellow when and what kind, pink how much, mint the Nikke picker (on Spending, the type's package fields) then Notes.
- Do give every transparent image the `sticker` treatment: white keyline from its own alpha, its own tilt and offset, spilling past its tile.
- Do show a NIKKE portrait (`nikkeIcon`, head-and-shoulders crops cut flat at the edges) as a `.photo-sticker` print instead: a square keyline border, the paper shadow, and `stickerStyle(i)`'s tilt scaled to a fifth. Die-cut is for art with a whole outline (bosses, gear, items); a die-cut round a cropped portrait traces the crop. Squads (`SquadIcons`), `NikkePicker` and `NikkeSheet` use it now (in the sheet's grid a portrait is bare art (`.photo-print`: no frame, no well) until picked, then peels up with a `.count-sticker`; missing art is a dashed `.photo-slot` with the initial); Banners use it too.
- Do let a picked print peel back off: the whole print is the remove button, labelled `Remove {name}`, and its top-right corner is dog-eared (`.photo-peel` inside a `.peel-off` button: the corner cut away and its cream back folded over, a fifth of the print, lifting to about a third on hover, focus and press). No separate X: a tab perched on a tilted print drew a stray line at some desktop zooms, and the fold already says "peel me". `NikkePicker`'s picks and `NikkeSheet`'s tray use it. 📌 stays for pinning the rate-up, never for removing.
- Do use `TapGroup` for any row of choices, `ChapterTabs` to switch a page's sub-pages, `StickyNote` for a field group, `.sticker` with `stickerStyle(i)` (`ui/src/utils/sticker.ts`) for art, and the shortcuts from `ui/uno.config.ts` (`paper`, `ink`, `ink-soft`, `rule`, `rule-ink`, `focus`, `press`, `tap-pick`, `btn-line`, `input-line`, `btn-save`, `savebar`, `page-title`, `running-head`). Colours are CSS variables in `ui/src/styles/app.css`; never hardcode a hex or `rgb()` in a page (tint a variable with `color-mix`; `--note-ink` and `--sepia` hold the colours that don't follow the theme). The fixed `cream` and `sepia` Uno colours and the `font-display` face (Zen Old Mincho) are the shortcuts' raw ingredients.
- Do gloss game terms with `GlossText`: a dotted underline that inherits the case, tracking and size of the label around it (a button must say so with `inherit`, or an uppercase `running-head` loses its caps), and a tap note that resets to normal-case sentence text at `w-64`, capped to the viewport. Where the label sits in a half-width note, the note fills the label's own width so it never reaches the card edge.
- Do make a secondary action on a note (open a picker, a one-tap shortcut) a `.btn-tape`: a strip of paper tape torn at both ends (`--tape`: white on a note, yellow washi on the bare day page where white would vanish into the cream, cream on the night page), note ink in both themes, ±0.6° like the note. Its icon is an emoji worn as a small sticker (`.tape-emoji`: 🎴 to open the Nikke picker, 📌 to pin the rate-up, 🎟️/💎 for PullSpend's All tix / All gems, 🗑️ for NikkeSheet's Clear all, 🧹 for its Clear filters, 🔄 to Refresh Costumes, Banners and Log), tilted, never a Phosphor glyph. It is an action, so not a `TapGroup` (a choice) and never the seal (the one primary action); `btn-line` stays for the remaining small utility buttons until they move to it (Stats sheets no longer use it). `NikkePicker`, `NikkeSheet`, `PullSpend`, Costumes, Banners and Log use it now.
- Do use `TapGroup` `box` (ink label stickers, the default) for short text and number choices, `underline` on a label line, and `glyph` for icon choices (there is no boxed ink-fill tap any more); a type field is a select (`input-line w-full`), with the picked option's icon inside the field when it has one.
- Do keep a pencil mark's dash in its draw keyframes only, so a settled mark is solid at any width; a `box` tap keeps a 44px minimum hit area round its label, with the label's border there but clear until picked, so a pick never shifts the row.
- Do set a long read (News) as the book's own text on the paper: Literata at 1.7 line-height, section heads in the mincho with no rule under them, `--rule` hairlines only round tables and images. Never reuse the `.note` class for anything that is not a sticky note: it re-points the ink to note ink.
- Do give a white game glyph (manufacturer, class, weapon) a pointy-top hexagon chip in keyline and sepia, the shape of the coloured element and burst hexes, with its rim a percentage of the box so a chip and a coloured hex match at every size: never a circle, never a fixed-pixel ring.
- Do show a gear piece with `GearPreview`: art and `.glyph-sticker` badges as stickers straight on the paper, no well; a dashed outline only while empty. A game icon shown outside a tap (`GearGlyph`) is a `.glyph-sticker` at a fixed tilt, and a count on art is a pastel `.count-sticker` label: never flat ink, never a printed chip.
- Do draw a chart straight on the paper (`LevelChart`): hand-inked history, no frame or gridlines, and what the form is about to save as a dashed pencil line; never notes crowding the curve.
- Do answer a calculator goal first on one note (Outpost's Level-up sim): the goal at chapter-title scale in the mincho, a bold verdict (a shortfall gets a wavy ink underline, never vermilion), where you stop today in two plain lines, then only the short rows; the working folds away. The Pace note under it heads the same way: the pace ("2.28 days a level") at that scale, where you stand against it as the bold verdict, then plain lines in the body face and the timetable. An emoji may stand in for missing art as a `sticker`, decoration only; controls keep Phosphor icons. A warning line on a note leads with a ⚠️ `.emoji-sticker` (the tally's shortfall, Exchange's Overcore heads-up), never a boxed Phosphor glyph; a count that needs the eye gets the wavy ink underline.
- Do show what a save does to balances the form can't see as one "After this save" tally on the note that holds the amount (`SideEffectPreview`, a `rows` list): each balance before → after, a dotted pencil track ending in an ink tick (`.step-track`) only under a row the save changes: a spend hatched at the end of what the balance had, a gain inked after the pencilled part toward the next step, and the "since Profile" remark once, pencilled in Klee One.
- Do show a collection as an album on the paper (Costumes): a running head per release month, newest first and undated last, then two columns of 2:3 `.photo-sticker` prints, the right column dropped half a caption, each tilted by its own id, the name in semibold and the costume in italic pencil under it, the price a `.count-sticker` leaning on the corner. Tapping a print lifts it into a native `<dialog>`: a flip card over a graphite backdrop. The front is the art, die-cut with a white keyline and a paper shadow, on a dotted mat in the costume's pastel (the glow and dots dim at night) with a "Details ↻" `.count-sticker` in the corner; the back is a note in that same pastel: a tilted thumbnail print, the name in display type, the grade as a doubled-keyline ink stamp, dashed ruled date and source rows and the price as a `.count-sticker`, every text clamped to two lines so the note never scrolls. Under the card on both faces sit ‹ Close › tapes and a pencil "n of N". The Database viewer is the same card in the element's pastel, with a slip of skin thumbnails above it, the name faint and huge up the margin behind the figure and the attribute icons as stickers over its feet; there "Details ↻" sits in the top left corner. One lift-in animation (none under reduced motion).
- Do set a read-only calendar as a playbill on the paper (Banners): "Now showing" and "Coming soon" running heads, each entry a contents line (bold name, dotted `--line` leaders, the date at the right edge, an italic pencil line under it, wavy-underlined in ink when a day or less is left), its `.photo-sticker` print in the margin with a roman act numeral on a pastel `.count-sticker` at its corner, the next act left blank with dashed outlines when nothing is announced.
- Do set a history as a diary on the paper (Log): a running head per day, each save a contents line (bold form, dotted `--line` leaders, the time at the right edge) with its rows and ranges in italic pencil under it; no rules between entries, `ChapterTabs` for the spreadsheets.
- Do lay out a read-only ranking as a ledger on the paper (Union Raid): the owner's figures on their own note, hit counts as pencil tally marks, a day as a pastel `.count-sticker` (one pastel per day), boss art in a dashed die-cut slot at 64px spanning the name and its sub line (the initial where art is still missing), each tilted from a fixed list, and a 💀 emoji sticker for a final hit. A stepped-through record (Solo Raid's past seasons) keys its `StickyNote` index and its 72px boss slot's tilt on the season, so each season turns up its own pastel and lean; never `Math.random`. The same stepper (`SeasonStepper`, `label` "Year") pages the Heatmap through one year's grid at a time, newest first, while the weekday note under it keeps counting every year.
- Do let a packed tap row share its label's line when it fits, dropping under the label when it doesn't (Anomaly's modules, the gear picker's slot and class; a gear preview heads its picker at 64px, never in a margin beside the rows). Set a range as a pencilled ruler (`.ruler`): a `--line` hairline track, an ink tab sticker thumb, `.ruler-marks` ticks and numerals under it with the current one bold, so its label carries no value.
- Do keep touch targets at 44px or more and Save at 48px; a control's edge uses `--line` (3:1), never `--rule`.
- Do check every colour on both pages and on its note; honor `prefers-reduced-motion`.
- Do set the desktop page as a book lying on the desk (768px and up): flat `--desk` around it (#e6ddcb by day, #15120f at night), 40px of desk above the book, the page block stepping out to the bottom right (three page edges in box-shadow), washi tape in note yellow and mint across the top corners (only over the empty corner, never a control), and a woven note-pink ribbon peeking out of the top edge. Not vermilion: that colour is the Save button's. No photo, texture or loose stickers on the desk; the column and the save bar keep their hairline edges.
- Do keep every element inside the column on desktop: `fixed` offsets from the column edge (`right-[max(1rem,calc(50%_-_17rem))]`).
  Reference sketch: `.impeccable/mocks/decision/r5-scatter.html` (local, gitignored)
  Full: .impeccable/design-full.md (read a section when you need its detail)
