# UI forms: Journal

## Purpose

The Journal-group forms: Gear, Level, Equip and Solo Raid, and the pieces Anomaly shares with Gear.
Anomaly's own rules are in `ui-anomaly/spec.md`. Shared store shape, save rules and pieces are in
`ui-pages/spec.md`. All paths are under `ui/src/`.

## Requirements

### Requirement: Solo Raid season

The Solo Raid form SHALL log the season after the highest one in the sheet and refuse a logged one.

#### Scenario: Season logged elsewhere

- **WHEN** the season is in column A at save time
- **THEN** the save is refused, the input stays, and "Read the sheet again" moves on

### Requirement: Raid boss art

Raid pages SHALL show a boss's art by name and property, and its initial when there is none.

#### Scenario: Unknown boss

- **WHEN** the name isn't in `bosses.json`
- **THEN** a dashed slot shows its initial

#### Scenario: No art for the property

- **WHEN** the boss is known but not with that property
- **THEN** its first image is shown

### Requirement: Level rows

A level save SHALL write one row per 5 levels, at most 20 levels at a time.

#### Scenario: Ten levels up

- **WHEN** the owner logs a level 10 above the last
- **THEN** two rows are written and the note is on the last

#### Scenario: Unreadable last level

- **WHEN** the last filled `synchroLevel` is not a number
- **THEN** the page refuses to load a level

### Requirement: No duplicate level save

After a level save, saving SHALL stay off until a new level is picked.

After a save the level store blanks `target` and stays `saved`; `canSave` is false until a new
level is picked (`store.edited()` on any level or date edit), so a stray second tap cannot log a
duplicate row.

#### Scenario: Second tap

- **WHEN** Save is tapped again right after a save
- **THEN** nothing is written

### Requirement: Gear cards

A gear save SHALL hold up to `GEAR_MAX_ITEMS` cards, and changing the source SHALL blank them.

#### Scenario: Source switched

- **WHEN** the owner picks another source
- **THEN** every card is blank and Undo puts them back

#### Scenario: Furnace result

- **WHEN** the source is a furnace
- **THEN** the result's manufacturer is the target's

### Requirement: Solo Raid damage and rank

Damage SHALL be accepted only in whole groups of three, and an empty rank SHALL be allowed.

Solo Raid damage is typed with locale separators; `parseDamage` accepts only whole groups of
three, and `rankText` keeps two decimals at most, comma or dot. An empty rank skips `rankText` and
writes `''`; a non-empty one it rejects still blocks the save (`toRow`).

#### Scenario: Rank not known yet

- **WHEN** the rank is left empty
- **THEN** a blank cell is written

#### Scenario: Bad rank

- **WHEN** a typed rank can't be read
- **THEN** the save is blocked

## Notes

### Detail: Solo Raid season

Duplicate guards re-read the sheet at save time, because another device may have logged (Anomaly's
is in `ui-anomaly/spec.md`):

- Solo Raid: refuses a season already in column A (`isLogged`). `load` reads the tab once through `readTabs` (the
  season stepper, `nextSeason` and `pastBosses` all use it), while `isLogged` reads column A unformatted at save time.
  `load` resets the season every time, so a season logged on another device moves the form on. A save it refuses does not
  load by itself (`refused`): the season on the other device may be this entry, and Save would log it again on the next number.
  "Read the sheet again" moves on and keeps the input.
- Level: `levelSteps` re-derives from the last level, so a stale page cannot log a lower one.
  Rejects a date before the last logged date.
- Gear has no duplicate guard and no once-a-day lock: several entries per day are normal.

### Detail: Raid boss art

Raid boss art (Solo Raid record and form, Union Raid boss list): `components/RaidBoss.vue`, an image from
`findRid` in `services/bosses/bosses.ts` over `ui/public/bosses.json` (fetched once per session by
`bossesStore`; any failure is an empty lookup). Key is boss name + property: Union Raid reads
`bossElement` (`toProperty`, `Electronic` → `Electric`), Solo Raid derives it from the weakness
(`propertyOf`, the reverse of `WEAK_TO`, the one property → weakness table). Names match exact, then
case-insensitive, trimmed and without a Union Raid variant code (`Material H D.M.T.R.`). A known boss
with no image for the property gets its first image. Unknown boss or a file that fails to load: the
dashed slot with the initial (`@error`). Each page sizes the slot through its own `.boss` class: 4rem in Union Raid (spanning the row's two lines), 4.5rem in Solo Raid. Tests: `bosses.test.ts`.

### Detail: Level rows

Level writes one row per `LEVEL_STEP` (5) level, never more than `LEVEL_MAX_JUMP` (20) per save.
Column C carries a per-row formula (`daysElapsed` in `levelRows.ts`), so these rows hold a formula
the app writes. The note goes on the last step row only.

Level: `lastLevel` throws when the last filled `synchroLevel` is not a number, so the page refuses to
load. A function cell in column A is refused by the writer.

Level keeps `history` (`levelHistory` in `levelRows.ts`: one point per date, the day's highest
level, unreadable rows skipped), read with the last level from columns A:B and drawn by
`LevelChart` (its last 90 days) when the window has two points or more.

### Detail: Gear cards

Gear: `GEAR_MAX_ITEMS` per save. Lowering the count only hides the cards past it (`activeCards`),
so raising it again restores their picks; a save resets the page to one blank card.
`setSource` to a different source blanks every card (picks mean different things per source; the page offers Undo). `removeCard` deletes one card, and the page's Undo puts it back (`restoreCard`). A Furnace result's manufacturer is forced to the target, and the card is complete
only if they match, so `Furnace` has no `resultManufacturer` column.

### Public surface

| Form                            | Tab(s) written                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anomaly (`anomalyStore`)        | `Anomaly`, plus `Gear` for gear drops; see `ui-anomaly/spec.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Gear (`gearStore`)              | `Gear`, plus `Furnace`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Level (`levelStore`)            | `LevelLog`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Equip (`equipStore`, read-only) | `EquipCompare` (a sheet formula; `services/equip/equipCompare.ts`; haul starts from the hand-filled `EquipBaseline` tab, ADR 0012; zero rows hidden). The page opens on worn / haul per manufacturer, each on its own `StickyNote` rendered as an open `<details>` (class × slot grid inside, no ruled lines; a glyph-only class column, a wavy ink underline where worn exceeds haul, and, if the owner folds a note, an over-worn cell is named under its title; open, the grid marks it instead), then the unused pieces in a fold-out (`<details>`, open only up to 12 tiles, the count in its title) as a `GearPreview` grid with counts, each tile captioned with its class and slot (three or fewer tiles fill a three-column row). There is no intro text. The Worn / haul heading is the only legend for the order; rows the grid cannot place (unknown manufacturer, class or slot) list under an "Unplaced" heading                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Solo Raid (`soloRaidStore`)     | `SoloRaid`, the Solo tab of `Raid`: the `SeasonStepper` (shared with Union Raid) steps through every logged season, read-only on a note whose pastel and tilt follow the season number (`StickyNote` `index`), the boss slot tilted from a three-entry list by season so it does not lock to the note (`toRecords`, unformatted, by header, parses damage (`damageCell`: a number cell, or hand-typed text through `parseDamage`) and rank (`parseRank`) once; the stepper shows the month, `formatMonth`; ranks show as `x.xx%` or `#n` (`showRank`); unreadable damage shows `—`; boss, damage, rank, a labelled "Weak to" with the element's icon and name, notes; no date, the stepper shows it; the damage carries a pencilled Klee One difference on the latest earlier season with the same weakness, naming it (`damageDelta`), none without a weakness, a match or both damages; a blank or unreadable rank shows `—` and an "Open the sheet" link, hidden on phones), then the next season as its last stop, where the page opens and stays after a save. The season can't be typed: it is the highest season in column A + 1 (`nextSeason`, so a tab sorted by hand can't reopen a logged one), and the form is hidden when the last filled cell isn't a number; a failed read shows its own error with a retry instead, never that message. There is no page title: the Solo | Rush | Union tabs name the page. A `focus` prop (`{ season }`, from a Rush line) steps to that season. Boss (`RaidBoss` art, updating as the boss is typed and the weakness picked; typing or picking a boss logged before fills in its weakness when none is chosen yet) and weakness (`TapGroup` `glyph`, colour icons) on a yellow note; date, damage, rank (optional: the rank is known only after the season ends, so empty writes a blank column F and the owner types it in by hand; Top % / Place as `TapGroup` `underline` on the Rank label line, the input on its own row; the chosen type survives a save and `discard`, and is not a dirty edit) and notes on a pink one; the last save as an apricot pencilled note |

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
- Gear source row (`pages/GearPage.vue`): the buttons drop the shared "Manufacturer" prefix (Arms,
  Selection Box, Arms Furnace) under a "Source" label; the row still writes the full
  `GEAR_SOURCES` string. The Day note is compact so card #1 is in reach on
  a phone: the Date field on its own full row (no item count; the cards and the Save label carry it), then Source and its hint. "Add another"
  (full width) follows the last card; a card after the first has a ✕ Remove, top-right whether open or folded (card 1 gets a ✕ Clear once it has picks). The
  page's one Undo bar (inside the savebar; it lapses on any edit, add, copy, save or after 8 s) covers a remove and a
  source switch. A blank card after the first has, on the Selection Box source only, a "Same as #n" tape in the picker header beside `#n` (`GearPicker` `aside` slot; `copyCard`, a deep copy; ADR 0019).
- Gear first screen: the head date uses the date field's locale format; every source has a one-line
  hint; an empty picker header is just "#n Gear" (no "Pick the ..." line until
  something is picked); an unpicked Manufacturer or Class row lists the option names in glyph order
  beside its label; the save hint appears when a card is incomplete or the date is missing ("Finish item 1 ›" for one
  card) and sits above the full-width Save button (ADR 0021). A new furnace card starts with the last card's target.
  At 10 items "Add another" is replaced by a one-line note.
- Gear cards (`pages/GearPage.vue`, `GearCard.vue`): only the card being worked on is open. A finished
  card folds to one line (preview tile, `#n`, name, "Edit") that reopens on tap, with the same ✕ Remove beside it from item 2; finishing a card opens
  the first incomplete one, after a 900ms beat (none under reduced motion) so the last pick is
  seen; it scrolls only if that card is off screen (`block: 'nearest'`, smooth), never to the top. A furnace sacrifice folds the same way (same beat, `FOLD_DELAY_MS` in `components/gear/fold.ts`), and sacrifice 2 opens once sacrifice 1 is whole, where a tape copies it into sacrifice 2; the result opens only after sacrifice 2 has folded, so nothing shifts under the tap that finished it (and stays when sacrifice 2 is opened again). Every fold and reveal eases the card's height over 240ms (`useHeightEase`, skipped under reduced motion), never a snap; the furnace result row hides its locked manufacturer; the target row echoes the picked name. After a save the page scrolls to the top, where the
  apricot saved note sits under the Day note and lists each saved piece and each furnace attempt (`lastSaved[].lines`). The save hint reads "Finish item K ›"
  and is a button that opens that card (or focuses the date). The hint's jump to the date is smooth and only if the field is off screen. A save error replaces it above Save (shown by
  `SaveButton`). Each card has one sr-only `h3` and one `role="status"` line; its previews are
  `quiet`, and picker group labels carry "Item n". Picker rows carry only their label; the header
  names the picks so far. No page states how to use it (owner-only app, `PRODUCT.md` Owner Preferences).
- Level (`components/level/LevelForm.vue`, the Level tab on Outpost, `ui-outpost/spec.md`; Outpost loads its
  store and gives the head and title): the unframed `LevelChart`
  (`components/level/LevelChart.vue`) on the paper: a hand-inked line with a filled dot per day over
  the last 90 days (the last 6 points when sparser; the caption then names the real span in days),
  the pace over that stretch in the caption as days a level (dropped while a target is pencilled), a pencilled first
  level at the left end, and one dashed pencil tick to the target the form would save. The axis
  always ends at the form date; an unsavable level shows no pencil. The only level control is the
  +5/+10/+15/+20 `TapGroup` chips (`levelChoices`: the next four milestones, so +3/+8/+13/+18 after a hand-typed 102; no typed box, no "Writes N rows" line: the pencil tick is the
  preview). Exception: with nothing logged yet the chips have no base, so a "Synchro level" number box (multiple of 5) takes the first level. A log that can't be read says so and offers no level. The "Last logged on 8 Nov 2026 (N days ago)" line follows. The date shows
  as "Logged for 10 Dec 2026. Change" and opens its field on a tap, or already when it is not today
  or is invalid (dashed border and `aria-describedby` to the save-bar reason). Notes sit on one
  yellow note. The one reason Save is dead shows once in the save bar (error-styled via
  `SaveButton`'s `problem`); after a save it reads "Saved N rows. Pick the next level to log more."
  The last save is an apricot note; the sheet range shows from `sm` up (ADR 0020). No confirm and no
  undo on purpose: a jump up to 20 is rare for a veteran account, and the form is append-only.

### Known gaps

- Raid boss art covers raptures graded `Boss` or `Centurion` in the bestiary, which is every Union Raid
  boss the CLI fetched; a hand-logged season naming another grade shows its initial. The bestiary has
  both `Thermite β` and `Thermite B` (one image, split elements); no season from Union Raid 35 on uses
  either, so which spelling wins is undecided.
