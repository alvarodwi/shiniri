# UI forms: shared shape and pieces

## Purpose

Each log form in the web app is a page, a Pinia store, and pure row logic that turns the entry into
sheet cells. This doc has what every form shares; per-form rules are in `ui-anomaly.md` (Anomaly),
`ui-journal.md` (Gear, Level, Equip, Solo Raid) and `ui-gacha.md` (pull forms, Overcore, Spending), with the
read-only Costumes and Banners pages in `ui-costumes-banners.md`. Routing and the Pulls/Log pages are in `ui-navigation.md`; the writer is in
`sheet-writer.md`. All paths are under `ui/src/`.

## Public surface

One form is `pages/<Name>Page.vue` + `stores/<name>Store.ts` + `services/<name>/<name>Rows.ts`, with a
test next to each store and rows file. Tabs and headers are in `config/sheets.ts` (`TabSpec`).

Shared pieces:

- Nikke names: `services/nikke/nikkeDatabase.ts` (`readNikkes`, `filterNikkes`, `attrOptions`, `attrIcon`, `attrLabel`, `nikkeIcon`) and
  `nikkePool.ts` (`ssrPool`), picked with `components/nikke/NikkePicker.vue`, whose search and filter panel is `NikkeFilters.vue`, shared with the Database page. Reads the CLI-written
  `NikkeDatabase` tab and caches nothing. `Nikke.limited` and `Nikke.overspec` are true only for a `TRUE` cell.
- Limits: `config/limits.ts` (`ANOMALY_RUNS`, `GEAR_MAX_ITEMS`, `LEVEL_STEP`, `LEVEL_MAX_JUMP`,
  `MAX_COPIES`).
- Shared UI: `TapGroup` is every row of tap choices (the `box` ink label, the default, with a pencil hairline on unpicked words; `underline`
  on a label line; `glyph` icons; the parent owns the state); `ChapterTabs` switches a page's sub-pages (Outpost, Raid, Pulls;
  past one line it splits evenly over two); every page shows the last save as an apricot remark
  `StickyNote`; `OvercoreRemark` (shows the `body_label` icon after "Body Labels") is the pencilled
  blue note for an Overcore save; `CurrencyLabel` and `CurrencyIcon` draw currencies;
  `GlossText` underlines game terms with their `GLOSSARY.md` line (`services/glossary/glossary.ts`
  reads that file at build time with `?raw`, skips everyday words and the app's own sections, marks a
  term once per text). `vite.config.ts` lets the dev server read the repo root for it.
- Carried-forward values: `.set-once` in `styles/app.css`, a `<details>` whose summary shows values set
  once (used by Anomaly).
- Dates: `gameDay` (`utils/gameDay.ts`), `useToday` (`utils/today.ts`, the same day kept current while a page stays open), `wibTimestamp` and `wibDay`, `isEntryDirty` (`utils/dirty.ts`).
- Cell text: `asText` and `cellToIsoDate` in `services/anomaly/anomalyRows.ts`, reused by other forms.

## Invariants and rules

- Every store has the same shape: `status` (`idle|loading|saving|saved|error`), `error`,
  `lastSaved`, `canSave`, `load(api)`, `save(api)`. `api` defaults to the shared `sheetsApi`, so
  tests pass a fake. Tested in each `*Store.test.ts`.
- `components/SaveButton.vue` is every form's save control and owns what sits beside it: the store's
  `error` (`role="alert"`) above the button, a `reason` line while Save is disabled (the page's
  `reason` prop, "Loading the sheet…" while loading; the Nikke forms use `utils/saveReason.ts`), a
  "Try again: " label prefix after a failed save, Ctrl/Cmd+Enter (ignored while a modal sheet is open), and with `saved` a "Saved ✓" line (the pull forms pass it, since the page's receipt can sit under the bar). While `saving` the button stays
  enabled and solid with `aria-busy`, and ignores clicks. The `hint` prop is a link above the full-width
  button that emits `hint` (Gear and Anomaly jump to the missing piece; ADR 0021); `aria-describedby`
  points at it.
- The six pull forms (Event, Ordinary, Social, Mold, Exchange, Extra) share `loadForm` and `saveForm` in
  `stores/pullForm.ts`: the status and error handling, the Overcore check, the write, and the clear and reload. A
  store passes its own reads, tab and rows. `saveForm` clears through the store's `discard`.
- `reread` on a form store: the error is of a read, or only a read can mend it. `SaveButton` then shows "Read the sheet
  again" above Save, which calls the store's `load` (or the page's `read` prop), instead of "Try again". It blocks Save on Level,
  Anomaly and Solo Raid. The pull forms have no Nikkes then, so they can't save either. A Spending entry that is complete
  still saves.
- A form is `inert` while its store is `saving`, because it starts over once the write lands.
- `components/DayNote.vue` sits under every form's date. Past the reset (midnight WIB on Spending) an empty form moves to the new day.
  One with input (`isDirty`) keeps its date and gets a note with a "Use today" button, because the runs may be from before the reset. A date
  picked by hand holds until the next reset. The day each date was set on is in `stores/formDays.ts`, so this works after
  leaving the page too. Tests for all forms: `pages/forms.test.ts`.
- `save` returns early unless `canSave`. A save is one `writeTabsAtEnd` call, so a form's data tab
  and its `Overcore` or `Gear` rows land together or not at all.
- The form is cleared before the post-save reload, so a failed reload cannot leave the entry to be
  saved twice. The status goes `saved` only if the reload works.
- `load` runs on every visit to a page, and on the pull forms also after another one saved (`ui-navigation.md`). It returns early when a save is running, and it must not wipe
  a typed entry.
- Duplicate guards re-read the sheet at save time, because another device may have logged. Which
  forms have one is in the per-group docs.
- Free text from the user goes through `asText` (leading `'`) so the sheet never parses it as a
  formula or date (`anomalyRows.test.ts`).
- `NikkePicker`: a full-row Pick button (beside it, a `pinned` button with that Nikke's portrait) over
  a grid of picked portraits as photo prints, each one its own remove button (a dog-eared corner,
  `.photo-peel`, says it peels off); the pick
  happens in `NikkeSheet`, a bottom sheet with
  a portrait grid, name search and attribute filters (OR within one attribute, AND across; options come
  from the data). A `Filters` toggle sits sticky under the search (a superscript counts all picks);
  open, all five attributes show at once as labelled glyph rows on a yellow `StickyNote` that scrolls away
  with the grid (opening scrolls back to the top). Clear filters (filters only, not the search) sits at
  the right of the toggle line while any filter is on. It starts closed each time the sheet opens. The same name can be picked again (badge counts repeats, the tray removes one),
  Enter picks the last hit, `single` picks and closes, and in `single` mode the `pinned` button hides once that
  Nikke is the pick.
- The mock sheet is keyed by spreadsheet id (`MOCK_SHEETS`), and a test checks the `SPREADSHEETS` ids
  are distinct. `vite.config.ts` pins test env ids so tests never read `.env.local`.

## Owns

Nothing persistent. Entry state is in-memory Pinia state. The sheet is the only copy of logged data
(`../../CLAUDE.md`).

## Gotchas

- The Journal tabs and Gacha tabs are in two spreadsheets (`VITE_JOURNAL_SHEET_ID`,
  `VITE_GACHA_SHEET_ID`). Overcore, Event, Ordinary, Mold, Social, Extra, Exchange and Spending are in
  the gacha one; Anomaly, Gear, Level and Solo Raid are in the journal one. A tab in `TabSpec` with
  a wrong id fails the header check.
- `NikkeDatabase` and `CostumeDatabase` are written by the CLI; the UI only reads them. The owner's
  own columns (`priceUsd`) sit right of the CLI's; reads find columns by name, so position is free.
- New forms follow the steps in `../../ui/CLAUDE.md` ("Adding a form"); `services/google` and
  `services/sheets` should not change.
