# UI stats: the Facts card

## Purpose

What the viewer sees and does on `/stats/random`: the card, its states, the pick sheet and the filter
panels. The engine (fact shape, loading, cache, date ranges) is in `ui-stats/spec.md`. Paths are under
`ui/src/`.

## Requirements

### Requirement: A random fact on opening

The page SHALL open on a random fact, and nothing SHALL carry over between visits.

Random (`roll`) picks a fact, then picks every filter from its real options, ignoring the
category. It never re-rolls on a `0` or an empty card. A filter with no options is left unchosen.

`FactsPage.vue` calls `reset()` (card back to `idle`) and `picker.reset()` on unmount, so nothing carries
between visits; the next visit rolls a fresh fact.

#### Scenario: Answer is zero

- **WHEN** a roll gives `0` or no answer
- **THEN** it is not rolled again

### Requirement: Card states

The card SHALL be in one of its named states and offer Retry on an error.

#### Scenario: Filter not chosen

- **WHEN** the tab is loaded and a filter is unchosen
- **THEN** the chips show and no answer does

#### Scenario: Retry after a roll

- **WHEN** a random fact's read failed and Retry is tapped
- **THEN** the same fact picks its filters again

### Requirement: Breakdown

A ready card SHALL let the viewer unfold the rows behind the answer.

#### Scenario: Many rows

- **WHEN** there are more than 10 rows
- **THEN** 10 show, then "Show all N"

### Requirement: Pick sheet

Picking SHALL go from a category to a fact, each step with a Random option.

#### Scenario: Load fails

- **WHEN** the chosen fact's tab can't be read
- **THEN** the sheet closes and the card shows the error

### Requirement: Filter panels

Filters SHALL be edited on the card, and each choice SHALL apply at once.

#### Scenario: First choice

- **WHEN** the first of two unchosen filters is chosen
- **THEN** the panel moves to the second

## Notes

### Detail: Card states

`pending`: the tab is loaded but not every filter is chosen. The card shows its filter chips
(`Label: …` for an unchosen one) and no answer. Chips show only on cards that carry `options` (`pending`, `ready`, `empty`), not on
`loading` or `error`.

`ready` carries the `answer` and its `breakdown`. `empty` is a `null` answer ("No answer."). `0` is `ready`.

`error` carries a message. `show` catches any throw: a failed read, a missing header
(`Tab X has no header "y".`), an unknown range preset. The error stays on that card only. The
card offers Retry (`retry`), which calls `show` again with the same values and the same pick
function, so a failed random roll picks its filters again.

### Detail: Breakdown

`components/stats/BreakdownFold.vue`, under the answer of a `ready` card: "Show the rows ✏️" /
"Hide the rows", collapsed, absent when `tied` and `rows` are both empty. Inside, Tied (N) with the
winner marked "(the answer)", then Rows (N), as running heads; each shows 10 lines, then
"Show all N"; the fold scrolls past half the screen. It is keyed on the fact and values, so a new
card starts folded. Above it, "tied with N more"
(`tiedMore`) when there is a tie. Tested in `BreakdownFold.test.ts` and `FactsPage.test.ts`.

### Detail: Pick sheet

The pick sheet is a store-held `sheet.step`: `category`, then `fact`. Each step has a Random
option. A category only limits the fact step. Choosing a fact loads its tab, so derived options
exist for the filters, then the sheet closes, also when the load failed. A double tap on a fact
while loading is ignored. The sheet focuses its dialog on open and on each step so Esc closes it,
and returns focus to the opener on close unless a filter
panel has taken it. There is no focus trap.

A list over 12 options (a filter's, or a category's fact titles) gets a search box above the
scrolling taps (`SearchList`). Esc in a non-empty search box only clears it.

The page's one Shuffle calls `picker.roll()` (all categories). The card's Randomize calls `picker.rollFilters()`: the same fact, every filter drawn again from its real options (the way to randomize a NIKKE filter, whose portrait sheet has no Random). The sheets' dice only pick a random category, fact or filter value.

### Detail: Filter panels

Filters are edited on the card. `openFilter` is the filter whose panel shows: by itself the first
unchosen one, else the chip the viewer tapped, or none after Close
and while the pick sheet is open. A first choice moves on to the
next unchosen filter, a change closes the panel, and every choice applies at once. The panel is a bottom
sheet over the card, with Random and Close; Esc closes it. `picker.roll()` is
the page's Shuffle: it forgets the panel state, then calls `stats.roll()`.

A Date range panel shows `any period`, Quick, Years and Custom. The From and To fields show the
current choice (`dateFields`), To never past today; `Use these dates` needs both, with From no later than To
or today. A custom value's
chip text comes from `chipText`.

### Public surface

- `stores/statsStore.ts`: `useStatsStore`, the card (`show`, `open`, `retry`, `setFilter`, `roll`,
  `reset`; a read that ends after a newer card was asked for, or after `reset`, is dropped). `stores/pickerStore.ts`: `usePickerStore`, the pick sheet and the card's filter panel. Each has a test file.
  The picker imports the card store, never the other way round.
- `pages/FactsPage.vue` has no idle screen: on mount it calls `picker.roll()`, so the page opens on a random fact (the store's `idle` only shows as a brief "Opening the book…"). The card is a `StickyNote` in its category's pastel with the category's emoji sticker on its corner (`services/stats/categoryLook.ts`, `CATEGORY_LOOK`, shared with the pick sheet); its running head names the sheet tab(s) the fact reads and the category. Chosen filter values are pastel `.count-sticker` labels, an unchosen one a wavy "pick ✏️"; the answer is set in the mincho with a highlighter swipe in another pastel. Shuffle, Pick a fact, Randomize and the sheets' Random are `.btn-tape` actions with emoji. `components/stats/PickSheet.vue` is the bottom
  sheet for "Pick a fact". `FilterSheet.vue` edits one filter on the card, with
  `DateRangeInput.vue` or `SearchList.vue` inside; both sheets sit in `SheetShell.vue`, the NIKKE picker's
  look. The pick sheet's categories are pastel notes with their emoji. The NIKKE filter opens `NikkeSheet` (single mode) narrowed to the fact's names, falling back to
  `FilterSheet` if the NikkeDatabase read fails. `SheetShell` sizes to its content up to 55dvh, then the body
  scrolls. `SearchList` is
  `box` `TapGroup` words only, never icons (one per line, left-aligned, for fact titles), with any option
  `isAny` reads (`/^any\b/`, in `services/stats/optionArt.ts`) on its own line on top. `DateRangeInput` is `box` taps under
  running heads, its `Use these dates` a `.btn-tape`. The route is `/stats/random` (see `ui-navigation/spec.md`).

### Card states

`card` is one of `idle`, `loading`, `pending`, `ready`, `empty`, `error`.
