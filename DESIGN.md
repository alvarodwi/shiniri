---
name: Shiniri
description: A paperback full of sticky notes for logging NIKKE progress: serif pages (sepia after dark), field groups on pastel notes, every image a die-cut sticker at its own tilt, and one vermilion Save.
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

<!-- impeccable:design-map -->
Name: Shiniri
Colors: primary: seal #c23a24 (night #dc6a50); neutral: page #f7f3ea (night #1e1a16), ink #2a241e (night #e8dcc6), pencil #6f6250 (night #a3957f); notes: yellow #f4dc7a, pink #f2b8c6, mint #a9d8c4, blue #b9cdf0, apricot #f6c79a, dimmed at night; note ink #231e18 (+more in the sidecar)
Fonts: Literata (body, label, wordmark, running head); Zen Old Mincho (chapter titles, Japanese); Klee One (handwritten margin remarks only)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 24px
Radius: none 0px, tap 3px, seal 6px, avatar 9999px
North Star: "The Annotated Paperback"
Rules:
- The Seal Rule. Vermilion marks the one primary action; selection and underlines are ink.
- The Note Ink Rule. Anything on a sticky note uses note ink #231e18, in both themes.
- The Night Book Rule. Dark mode is the same book at night: sepia page, cream ink, dimmed pastels; no black, no grey.
- The Serif Rule. Every word is serif.
- The Pencil Rule. Klee One only for remarks the app writes in the margin (last save, Overcore remark, the Level chart's pencilled pace and target).
- The Tabular Rule. Numbers use tabular lining figures.
- The Full Row Rule. Every input, select and picker button fills its row; a related pair splits it evenly, unless one is a short number (Solo Raid's season, 80px) beside a long name.
- The Upright Control Rule. Tilt belongs to notes (±1° when holding controls, ±5° for remarks) and stickers (±20°); a sticker never covers a control or its label.
- The Pencil Mark Rule. A picked word or number gets a hand-drawn ink mark, no boxes (`TapGroup` `ring` for numerals, `box` for words, `underline` for a short word pair on a label line); a picked icon (`glyph`) peels up as a die-cut sticker instead, the rest stay flat in full ink; filter chips stay boxed for now. Sub-pages are `ChapterTabs`, a centred contents line with a pencil underline on the open chapter.
Don't:
- Don't use a sans-serif face anywhere.
- Don't draw ruled lines across the page or notes.
- Don't rotate a control beyond its note's tilt, or let a sticker cover one.
- Don't use vermilion for selection, underlines, decoration, or on more than one action per screen.
- Don't put Yan on inner pages; her places are the toolbar avatar, sign-in and Facts.
- Don't pick tilts at random at runtime; use fixed per-index lists.
- Don't list logged history on form pages; that belongs to a future dashboard.
Do:
- Do put related fields on one `StickyNote` (pastels in page order: yellow, pink, mint, blue, apricot; the last-save note is apricot).
- Do give every transparent image the `sticker` treatment: white keyline from its own alpha, its own tilt and offset, spilling past its tile.
- Do show a NIKKE portrait (`nikkeIcon`, head-and-shoulders crops cut flat at the edges) as a `.photo-sticker` print instead: a square keyline border, the paper shadow, and `stickerStyle(i)`'s tilt scaled to a fifth. Die-cut is for art with a whole outline (bosses, gear, items); a die-cut round a cropped portrait traces the crop. Squads (`SquadIcons`) use it now; NikkePicker, NikkeSheet and Banners move to it next.
- Do use `TapGroup` for any row of choices, `ChapterTabs` to switch a page's sub-pages, `StickyNote` for a field group, `.sticker` with `stickerStyle(i)` (`src/utils/sticker.ts`) for art, and the shortcuts from `uno.config.ts` (`paper`, `ink`, `ink-soft`, `rule`, `rule-ink`, `focus`, `press`, `tap-pick`, `btn-line`, `input-line`, `btn-save`, `savebar`, `page-title`, `running-head`). Colours are CSS variables in `src/styles/app.css`; never hardcode a hex in a page.
- Do prefer `TapGroup` `ring` / `box` (pencil marks) over boxed ink-fill taps for text and number choices, and `glyph` for icon choices.
- Do show a gear piece with `GearPreview`: art and `.glyph-sticker` badges as stickers straight on the paper, no well; a dashed outline only while empty. A game icon shown outside a tap (`Glyph`) is a `.glyph-sticker` at a fixed tilt, and a count on art is a pastel `.count-sticker` label: never flat ink, never a printed chip.
- Do draw a chart straight on the paper (`LevelChart`): hand-inked history, no frame or gridlines, and what the form is about to save as a dashed pencil line; never notes crowding the curve.
- Do answer a calculator goal first on one note (Outpost's Level-up sim): the goal at chapter-title scale in the mincho, a bold verdict (a shortfall gets a wavy ink underline, never vermilion), where you stop today in two plain lines, then only the short rows; the working folds away. An emoji may stand in for missing art as a `sticker`, decoration only; controls keep Phosphor icons.
- Do lay out a read-only ranking as a ledger on the paper (Union Raid): the owner's figures on their own note, hit counts as pencil tally marks, a day as a pastel `.count-sticker` (one pastel per day), an empty dashed slot with the initial where art is still missing, and a 💀 emoji sticker for a final hit.
- Do keep touch targets at 44px or more and Save at 48px; a control's edge uses `--line` (3:1), never `--rule`.
- Do check every colour on both pages and on its note; honor `prefers-reduced-motion`.
- Do keep every element inside the column on desktop: `fixed` offsets from the column edge (`right-[max(1rem,calc(50%_-_17rem))]`).
Reference sketch: `.impeccable/mocks/decision/r5-scatter.html` (local, gitignored)
Full: .impeccable/design-full.md (read a section when you need its detail)
