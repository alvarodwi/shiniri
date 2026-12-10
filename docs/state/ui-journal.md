# UI forms: Journal

## Purpose

The Journal-group forms: Anomaly, Gear, Level, Equip and Solo Raid. Shared store shape, save rules
and pieces are in `ui-pages.md`. All paths are under `ui/src/`.

## Public surface

| Form | Tab(s) written |
| --- | --- |
| Anomaly (`anomalyStore`) | `Anomaly`, plus `Gear` for gear drops |
| Gear (`gearStore`) | `Gear`, plus `Furnace` |
| Level (`levelStore`) | `LevelLog` |
| Equip (`equipStore`, read-only) | `EquipCompare` (a sheet formula; `services/equip/equipCompare.ts`; haul starts from the hand-filled `EquipBaseline` tab, ADR 0012; zero rows hidden). The page opens on worn / haul per manufacturer, each on its own `StickyNote` rendered as an open `<details>` (class × slot grid inside, no ruled lines; a glyph-only class column, a wavy ink underline where worn exceeds haul, and, if the owner folds a note, an over-worn cell is named under its title; open, the grid marks it instead), then the unused pieces in a fold-out (`<details>`, open only up to 12 tiles, the count in its title) as a `GearPreview` grid with counts, each tile captioned with its class and slot (three or fewer tiles fill a three-column row). There is no intro text. The Worn / haul heading is the only legend for the order; rows the grid cannot place (unknown manufacturer, class or slot) list under an "Unplaced" heading |
| Solo Raid (`soloRaidStore`) | `SoloRaid`, the Solo tab of `Raid`: the `SeasonStepper` (shared with Union Raid) steps through every logged season, read-only on a note whose pastel and tilt follow the season number (`StickyNote` `index`), the boss slot tilted from a three-entry list by season so it does not lock to the note (`toRecords`, formatted values; boss, damage, rank, a labelled "Weak to" with the element's icon and name, notes; no date, the stepper shows it), then the next season as its last stop, where the page opens and stays after a save. The season can't be typed: it is the highest season in column A + 1 (`nextSeason`, so a tab sorted by hand can't reopen a logged one), and the form is hidden when the last filled cell isn't a number. Boss (`RaidBoss` art, updating as the boss is typed and the weakness picked) and weakness (`TapGroup` `glyph`, colour icons) on a yellow note; date, damage, rank (Top % / Place as `TapGroup` `underline` on the Rank label line, the input on its own row) and notes on a pink one; the last save as an apricot pencilled note |

- Gear pieces: `components/gear/GearPicker.vue` (Anomaly drops, every Gear card piece) heads with
  a 64px `GearPreview.vue` beside the picker's label (led by the card's `#n`, passed in the default
  slot) and the piece's name (or what is still missing), then labelled Slot (`TapGroup` `box`, hidden
  when the boss fixes it), Manufacturer and Class rows (`TapGroup` `glyph`), each label sharing its
  row's line when the taps fit beside it (flex-wrap; Manufacturer's five glyphs drop below it on a
  phone). Anomaly's Modules taps sit on their label's line the same way, and its Stage is nine `box` taps; Furnace results lock the manufacturer to the target, and the furnace Target
  row (`ManufacturerTaps`, also on Molds) is `glyph` too. `GearPreview` is the inventory tile: a
  dashed outline when empty, else the art as a die-cut sticker straight on the paper (tilt fixed by slot),
  manufacturer and class as small ink glyph stickers (`.glyph-sticker`, the picked-tap look) down
  its left edge, and with `count` an ink stack chip
  (Equip). It carries the piece's name as screen-reader text; the name line beside it is
  `aria-hidden`.
- Gear source row (`pages/Gear.vue`): the buttons drop the shared "Manufacturer" prefix (Arms,
  Selection Box, Arms Furnace) under a "Source" label; the row still writes the full
  `GEAR_SOURCES` string. The Day note is compact so card #1 is in reach on
  a phone: Date beside an Items stepper (- n +, 1-10), then Source. "Add another" (full width)
  follows the last card; a card after the first has a quiet "Remove #n" (the page offers "Undo"
  until the next add or save; the stepper's - and + use the same remove and add) and, while blank,
  a "Same as #n" tape (`copyCard`, a deep copy) on the Selection Box source only (ADR 0019).
- Gear first screen: the head date uses the date field's locale format; the source hint shows only
  for Box and Furnace; an empty picker header is just "#n Gear" (no "Pick the ..." line until
  something is picked); an unpicked Manufacturer or Class row lists the option names in glyph order
  beside its label; the save hint appears only when there is more than one card (or no date), and sits
  beside the Save button (also for one card: "Finish item 1 ›"), so the savebar is one line. A new furnace card starts with the last card's target.
  At 10 items "Add another" is replaced by a one-line note.
- Gear cards (`pages/Gear.vue`, `GearCard.vue`): only the card being worked on is open. A finished
  card folds to one line (preview tile, `#n`, name, "Edit") that reopens on tap, with the same ✕ Remove beside it from item 2; finishing a card opens
  the first incomplete one, after a 900ms beat (none under reduced motion) so the last pick is
  seen; it scrolls only if that card is off screen (`block: 'nearest'`, smooth), never to the top. A furnace sacrifice folds the same way, and sacrifice 2 and the result open only once sacrifice 1 is whole, where a tape copies it into sacrifice 2; the furnace result row hides its locked manufacturer; the target row echoes the picked name. After a save the page scrolls to the top, where the
  apricot saved note sits under the Day note and lists each saved piece and each furnace attempt (`lastSaved[].lines`). The save hint reads "Finish item K ›"
  and is a button that opens that card (or focuses the date). A save error replaces it above Save (shown by
  `SaveButton`). Each card has one sr-only `h3` and one `role="status"` line; its previews are
  `quiet`, and picker group labels carry "Item n". Picker rows carry only their label; the header
  names the picks so far. No page states how to use it (owner-only app, `PRODUCT.md` Owner Preferences).
- Level (`pages/Level.vue`): running head and chapter title, the unframed `LevelChart`
  (`components/level/LevelChart.vue`) on the paper: a hand-inked line with a dot per day, the daily
  pace pencilled in the caption, and a dashed pencil line to the target the form would save (only
  while it can save); date, level and notes on one yellow note, and the last save as an apricot
  note.

## Invariants and rules

- Duplicate guards re-read the sheet at save time, because another device may have logged:
  - Anomaly: any row for the game date locks the day (`loggedRows`, `locked`). Rows are always the
    full daily limit (5, or 10 on a double day).
  - Solo Raid: refuses a season already in column A (`isLogged`). `load` reads `A:G` once, formatted (the
    season stepper and `nextSeason` both use it), while `isLogged` reads column A unformatted at save time.
    `load` resets the season every time, so a season logged on another device moves the form on.
  - Level: `levelSteps` re-derives from the last level, so a stale page cannot log a lower one.
    Rejects a date before the last logged date.
  - Gear has no duplicate guard and no once-a-day lock: several entries per day are normal.
- Anomaly gear rows exist only when the run can drop gear (`needsGear`): not Kraken, and dropped (stage
  9 always drops). `toRow` blanks gear otherwise.
- Anomaly: Double day is a toggle, not optional runs (ADR 0022). Turning it off only hides runs 6 to
  10 (`activeRuns` slices); their edits stay in the store and return when it is turned back on. The
  locked view's "Open the sheet" link shows from `sm` up only. Changing the date only re-reads the day (`readDay`); the drafted runs stay in the store.
  Boss and stage are carried forward in `components/anomaly/RunCard.vue` (`.set-once`, short boss
  names in a `TapGroup`). Dropped is a Dropped / No drop `TapGroup` pair, Double day a one-option toggle; stage 9 shows
  "Stage 9 always drops." is dropped, no note. The summary reads "Stage N · drops <item>", then, once the run is whole (`isRunComplete`), a check
  with its drop and modules (italic until touched); an incomplete run says nothing there, the empty gear slot and
  the save hint carry it (ADR 0022). Notes take their colour in page order, a complete run turns mint. A picked
  gear piece folds to one line (preview, name, Edit) after 700ms and reopens on tap; the run card itself never
  folds. A pick that finishes a run eases (after 700ms, `nearest`, `scroll-mb-32` clear of the save bar) to the
  next run needing gear. A card has no "same gear" shortcut: drops are random, so repeats are rare (ADR 0019).
- Anomaly save bar (`pages/Anomaly.vue`): the "Pick the gear for run N ›" hint (above the button, ADR 0021) scrolls to that run
  (`id="run-N"`), the save error sits above the button (which then reads "Try again: Save N runs for <date>"),
  and the "Saved ..." note sits at the top of the page and eases into view (`nearest`, after a beat) after each save. No scroll here is instant or centred, except under reduced motion. A pick that
  completes a run's gear scrolls to the next run still needing gear. The save label and the locked summary show
  the date as "10 Dec 2026" (`prettyDate`).
- Anomaly locked view (`pages/Anomaly.vue`): a summary line (the haul) and one bordered row per
  logged run, never merged (ADR 0022): boss art (`bossArt` in `components/gear/art.ts`: each Anomaly boss maps straight to the
  bestiary image of its Anomaly property, `img/boss/<rid>.webp`; also used by `RunCard` and the Stats
  option art), stage, a drop badge, the note, a `GearPreview` tile only when the row has a
  class (Kraken and no-drop rows have none), and the module count as a badge on the rock icon,
  always last so it stays at the right edge.
  "Log the next day" (steps `store.date` by one) sits above the rows; below them, the desktop-only sheet link.
  The "Saved ..." note reads "N runs" or "N gear pieces"; the sheet range shows on `sm` and up only (ADR 0020).
- Raid boss art (Solo Raid record and form, Union Raid boss list): `components/RaidBoss.vue`, an image from
  `findRid` in `services/bosses/bosses.ts` over `ui/public/bosses.json` (fetched once per session by
  `bossesStore`; any failure is an empty lookup). Key is boss name + property: Union Raid reads
  `bossElement` (`toProperty`, `Electronic` → `Electric`), Solo Raid derives it from the weakness
  (`propertyOf`, the reverse of `WEAK_TO`, the one property → weakness table). Names match exact, then
  case-insensitive, trimmed and without a Union Raid variant code (`Material H D.M.T.R.`). A known boss
  with no image for the property gets its first image. Unknown boss or a file that fails to load: the
  dashed slot with the initial (`@error`). Each page sizes the slot through its own `.boss` class: 4rem in Union Raid (spanning the row's two lines), 4.5rem in Solo Raid. Tests: `bosses.test.ts`.
- Level keeps `history` (`levelHistory` in `levelRows.ts`: one point per date, the day's highest
  level, unreadable rows skipped), read with the last level from columns A:B and drawn by
  `LevelChart` when there are two points or more.
- Level writes one row per `LEVEL_STEP` (5) level, never more than `LEVEL_MAX_JUMP` (20) per save.
  Column C carries a per-row formula (`daysElapsed` in `levelRows.ts`), so these rows hold a formula
  the app writes. The note goes on the last step row only.
- Level: `lastLevel` throws when the last cell of column A is not a number, so the page refuses to
  load. A function cell in column A is refused by the writer.
- Gear: `GEAR_MAX_ITEMS` per save. Lowering the count only hides the cards past it (`activeCards`),
  so raising it again restores their picks; a save resets the page to one blank card.
  `setSource` to a different source blanks every card (picks mean different things per source; the page offers Undo). `removeCard` deletes one card, and the page's Undo puts it back (`restoreCard`). A Furnace result's manufacturer is forced to the target, and the card is complete
  only if they match, so `Furnace` has no `resultManufacturer` column.
- Solo Raid damage is typed with locale separators; `parseDamage` accepts only whole groups of
  three, and `rankText` keeps two decimals at most, comma or dot.

## Gotchas

- `Anomaly` has a headerless column I (the note); its header list ends with `''`.

## Known gaps

- Raid boss art covers raptures graded `Boss` or `Centurion` in the bestiary, which is every Union Raid
  boss the CLI fetched; a hand-logged season naming another grade shows its initial. The bestiary has
  both `Thermite β` and `Thermite B` (one image, split elements); no season from Union Raid 35 on uses
  either, so which spelling wins is undecided.

- Anomaly always logs the full daily limit; logging a partial day (1 to the limit runs) was in the first
  spec and was dropped. (unconfirmed whether still wanted)
