# UI stats: the Facts card

## Purpose

What the viewer sees and does on `/stats/random` and `/stats/pinned`: the card, its states, the pick sheet and the filter
panels. The engine (fact shape, loading, cache, date ranges) is in `ui-stats.md`. Paths are under
`ui/src/`.

## Public surface

- `stores/statsStore.ts`: `useStatsStore`, the card (`show`, `open`, `retry`, `setFilter`, `roll`,
  `reset`). `stores/pickerStore.ts`: `usePickerStore`, the pick sheet and the card's filter panel. Each has a test file.
  The picker imports the card store, never the other way round.
- `pages/Facts.vue` has no idle screen: on mount it calls `picker.roll()`, so the page opens on a random fact (the store's `idle` only shows as a brief "Opening the book…"). A `fact` query (a pin's Details link) instead calls `statsStore.open(id, values)`: that fact with those values, a value its filter no longer offers left unchosen (so the card is `pending` on it), a custom range always taken. An unknown id rolls as usual. The page drops the query with `router.replace` first, so Back still returns to Pinned. The card is a `StickyNote` in its category's pastel with the category's emoji sticker on its corner (`services/stats/categoryLook.ts`, `CATEGORY_LOOK`, shared with the pins and the pick sheet); its running head names the sheet tab(s) the fact reads and the category. Chosen filter values are pastel `.count-sticker` labels, an unchosen one a wavy "pick ✏️"; the answer is set in the mincho with a highlighter swipe in another pastel. Shuffle, Pick a fact, Randomize, Pin and the sheets' Random are `.btn-tape` actions with emoji. `components/stats/PickSheet.vue` is the bottom
  sheet for "Pick a fact". `FilterSheet.vue` edits one filter on the card, with
  `DateRangeInput.vue` or `SearchList.vue` inside; both sheets sit in `SheetShell.vue`, the NIKKE picker's
  look. The pick sheet's categories are pastel notes with their emoji. The NIKKE filter opens `NikkeSheet` (single mode) narrowed to the fact's names, falling back to
  `FilterSheet` if the NikkeDatabase read fails. `SheetShell` sizes to its content up to 55dvh, then the body
  scrolls. `SearchList` is
  `box` `TapGroup` words only, never icons (one per line, left-aligned, for fact titles), with any option
  `isAny` reads (`/^any\b/`, in `services/stats/optionArt.ts`) on its own line on top. `DateRangeInput` is `box` taps under
  running heads, its `Use these dates` a `.btn-tape`. The route is `/stats/random` (see `ui-navigation.md`).

## Pins

- `stores/pinStore.ts` (`usePinStore`) holds up to `PIN_CAP` (6) pins, each `{ id, values }` (the fact and the filter values it was pinned under), in `localStorage` under `PIN_KEY` (`services/stats/pins.ts`). This browser only: no server copy, so a new device has none. `readPins` drops ids missing from `FACTS`, malformed entries and anything past the cap, and reads nothing when storage is blocked.
- Each pin is a small `StickyNote` in its category's pastel. The card shows Pin / Unpin once it is `ready` or `empty`; at the cap Pin is disabled with a message. `components/stats/PinStrip.vue` is the whole of `pages/Pinned.vue` (`/stats/pinned`, a "n of 6" count by the title, an empty line linking to Facts); it answers each pin through `statsStore.load` (shared cache), one at a time, with "tied with N more" under a tied answer and no fold. Each pin has "🔍 Details" beside Unpin, linking to `detailsLink(pin)` (`/stats/random?fact=<id>&<filterId>=<value>…`, in `pins.ts`). Tests: `pins.test.ts`, `pinStore.test.ts`, and the open path in `statsStore.test.ts`.

## Breakdown fold

`components/stats/BreakdownFold.vue`, under the answer of a `ready` card: "Show the rows ✏️" /
"Hide the rows", collapsed, absent when `tied` and `rows` are both empty. Inside, Tied (N) with the
winner marked "(the answer)", then Rows (N), as running heads; each shows 10 lines, then
"Show all N"; the fold scrolls past half the screen. It is keyed on the fact and values, so a new
card starts folded; a card opened from a Details link starts unfolded. Above it, "tied with N more"
(`tiedMore`) when there is a tie. Not component-tested (no Vue test library); checked in mock mode.

## Card states

`card` is one of `idle`, `loading`, `pending`, `ready`, `empty`, `error`.

- `pending`: the tab is loaded but not every filter is chosen. The card shows its filter chips
  (`Label: …` for an unchosen one) and no answer. Chips show only on cards that carry `options` (`pending`, `ready`, `empty`), not on
  `loading` or `error`.
- `ready` carries the `answer` and its `breakdown`. `empty` is a `null` answer ("No answer."). `0` is `ready`.
- `error` carries a message. `show` catches any throw: a failed read, a missing header
  (`Tab X has no header "y".`), an unknown range preset. The error stays on that card only. The
  card offers Retry (`retry`), which calls `show` again with the same values and the same pick
  function, so a failed random roll picks its filters again.
- The page's one Shuffle calls `picker.roll()` (all categories). The card's Randomize calls `picker.rollFilters()`: the same fact, every filter drawn again from its real options (the way to randomize a NIKKE filter, whose portrait sheet has no Random). The sheets' dice only pick a random category, fact or filter value.
- Random (`roll`) picks a fact, then picks every filter from its real options, ignoring the
  category. It never re-rolls on a `0` or an empty card. A filter with no options is left unchosen.
- The pick sheet is a store-held `sheet.step`: `category`, then `fact`. Each step has a Random
  option. A category only limits the fact step. Choosing a fact loads its tab, so derived options
  exist for the filters, then the sheet closes, also when the load failed. A double tap on a fact
  while loading is ignored. The sheet focuses its dialog on open and on each step so Esc closes it,
  and returns focus to the opener on close unless a filter
  panel has taken it. There is no focus trap.
- Filters are edited on the card. `openFilter` is the filter whose panel shows: by itself the first
  unchosen one, else the chip the viewer tapped, or none after Close. A first choice moves on to the
  next unchosen filter, a change closes the panel, and every choice applies at once. The panel is a bottom
  sheet over the card, with Random and Close; Esc closes it. `picker.roll()` is
  the page's Shuffle: it forgets the panel state, then calls `stats.roll()`.
- A list over 12 options (a filter's, or a category's fact titles) gets a search box above the
  scrolling taps (`SearchList`). Esc in a non-empty search box only clears it.
- A Date range panel shows `any period`, Quick, Years and Custom. The From and To fields show the
  current choice (`dateFields`), To never past today; `Use these dates` needs both, with From no later than To
  or today. A custom value's
  chip text comes from `chipText`.
- `Facts.vue` calls `reset()` (card back to `idle`) and `picker.reset()` on unmount, so nothing carries
  between visits; the next visit rolls a fresh fact.
