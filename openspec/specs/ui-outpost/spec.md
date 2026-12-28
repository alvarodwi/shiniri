# Outpost page (`/journal/outpost`)

## Purpose

Calculators for the passive-resource boxes (1H, 2H, 4H, 8H, 12H, 24H), the investment funds
(CG supply boxes and growth sets) and for synchro level-ups, plus the Level form. The calculators
write nothing to the sheet; the Level form writes `LevelLog` (`ui-journal/spec.md`). Code: `ui/src/pages/OutpostPage.vue`,
`ui/src/components/outpost/` (`LevelUpSim.vue`, `CountInput.vue`, `CurrencyAmount.vue`,
`EachHint.vue`), `ui/src/services/outpost/outpost.ts`, `ui/src/components/level/LevelForm.vue`. The
Level-up sim tab and its Pace note: `ui-level-up-sim/spec.md`.

## Requirements

### Requirement: Tabs keep their input

The page SHALL hold Resource gen, Level-up sim and Level tabs whose typed values survive a switch.

#### Scenario: Metadata fails

- **WHEN** the `Metadata` read fails
- **THEN** the two calculator tabs show the error and the Level tab still logs

#### Scenario: Link to a tab

- **WHEN** the address has `?tab=sim`
- **THEN** the sim opens once and the query is dropped

### Requirement: Box worth

One box SHALL be worth `floor(perMin × mod × 60 × hours)`, rounded per box and then multiplied by the count.

#### Scenario: 24H core dust box

- **WHEN** the outpost level is 747
- **THEN** one box gives 2915

### Requirement: Box counts

Counts SHALL be kept per resource and size, on the device only.

#### Scenario: Reload

- **WHEN** the owner reloads the page
- **THEN** the counts are still there

### Requirement: Investment funds

Funds SHALL be counted apart from the regular boxes.

#### Scenario: Funds typed

- **WHEN** a growth set count is typed
- **THEN** the funds' worth changes and the box total does not

### Requirement: Total

The Total SHALL stay in view and add boxes or boxes and funds as picked.

#### Scenario: Cleared by mistake

- **WHEN** the owner taps Clear counts
- **THEN** the button turns into Undo clear until the next edit

### Requirement: Screenshot reading

Reading an inventory screenshot SHALL set only the counts of the cases seen, or nothing when any is unclear.

#### Scenario: Case not in the shot

- **WHEN** an owned case doesn't show
- **THEN** its count is kept

#### Scenario: Broken order

- **WHEN** the matched cases break the expected order
- **THEN** nothing is filled and the dialog gives the reason

### Requirement: Typed numbers

Every typed number SHALL be whole and bounded.

#### Scenario: Fraction or negative

- **WHEN** the owner types a negative count and leaves the field
- **THEN** the field goes back to the kept value

## Notes

Paperback layout (DESIGN.md): running head and chapter title, the tabs as `ChapterTabs` (a centred contents
line with a pencil underline). Field groups sit on `StickyNote`s in page order: on Resource gen the level and
level (yellow), the boxes (pink), challenger boxes (mint), investment funds (blue, the note
is the `<details>`) and the Total, a sticky `savebar` strip; on Level-up sim the goal and Resources to use (yellow, `TapGroup` `box`) and
the goal answer (pink), the Pace note (mint) and "Edit what you have" (blue, also the `<details>`), the reach line
inside the goal note. A 🎯 emoji sticker sits beside the goal number, a ⏳ beside the Pace note's verdict. Crate and box art are `sticker`s; inline currency icons (`CurrencyAmount`, `CurrencyLabel`)
are `sticker-sm`.

### Detail: Tabs keep their input

In-page tabs, **Resource gen**, **Level-up sim** and **Level**, in that order, opening on Resource gen; all
kept mounted (`v-show`) so typed values survive a switch. `?tab=<gen|sim|level>` opens one tab once and is
then dropped from the URL (like Raid's `?view=`); clicking a tab writes nothing to the URL. `/journal/level` and
`/level` redirect to `?tab=level`. `OutpostPage.vue` owns the outpost level, the box counts, the sheet reads and
the `levelStore` load (the form and the sim's Pace note share it); the sim only reads the counts, so boxes
set on Resource gen feed it. A failed Metadata read shows its error on the two calculator tabs only, with "Read the sheet again", so the
Level tab still logs.

### Detail: Box worth

Rates come from the `Metadata` tab, columns `A:D` (`level`, `credits_min`, `data_min`,
`dust_min`): base per-minute rates by outpost level, sheet formulas over the game table in
`L:W`. Row 1 is a title and the headers are on row 2, so `readRates` finds the row whose first
cell is `level` and checks the four headers verbatim. Levels 1-800 are filled. Layout and origin of
the tab: `docs/sheet-formulas.md`, Metadata and BoxCalc.

The level is the newest non-empty `Profile.outpostLevel` (`readLatest`), with an override field.

Tactics Academy is fixed at maxed: ×1.6 credits, ×1.45 battle data, ×1.45 core dust (`MAXED`). The
research can't be undone in game, so it isn't read from the sheet.

One box is `floor(perMin × mod × 60 × hours)`, rounded per box like BoxCalc's `ROUNDDOWN`, then
× count. The test pins BoxCalc's level-700 figures. Checked in game at level 747: a 24H core dust
box gives 2915, the same as the page.

### Detail: Box counts

Each resource has its own boxes, opened separately, so the counts are a grid: six sizes × three
resources (`Counts`, by resource then hours), not one count per size. Total per resource is the sum
over sizes. They are kept in `localStorage` (`shiniri.outpost.boxes`), per device. They are a
scratchpad, not logged data.

Challenger boxes are flat, not by hours: each is opened as 88,458 battle data or 16 core dust
(`CHALLENGER`), whatever the outpost level. `Counts.challenger` holds how many you'd open as each,
entered in a Challenger row of the Boxes grid (the label on its own line, then inputs under the
core dust and battle data columns, none for credits), and `total` adds them to those two
resources. Counts saved before it read as none.

### Detail: Investment funds

Investment funds are their own note under the Challenger boxes, folded shut until opened (a `.fold`
`<details>` like the sim's "Edit what you have", style in `styles/app.css`): the boxes kept locked
and opened together at a level-up event. Each opens into regular boxes, so a box from them is worth the matching case
(same rate, same Tactics Academy modifier, no new constants). `Counts.supply` is how many CG supply
boxes you'd open as each resource, entered under core dust, battle data and credits like the
Challenger row: 1H core dust, 1H battle data or 3H credits (`SUPPLY_HOURS`). `Counts.growth` is how
many growth sets of each size, one count per size, since a set gives one box of every resource at
those hours; each row shows what one set gives per resource, led by the currency icon. Their worth is
`fundsTotal`; `total` does not include it. Both counts live in the same `shiniri.outpost.boxes` key, and saves from
before them read as none (`cleanCounts`).

### Detail: Total

The Total is a sticky strip at the bottom of Resource gen (`savebar`, so the answer stays in view while counts are typed): headed Total and set like a ledger sum: each resource named small with its currency icon, its figure bold below (fluid, so nine digits fit a 320px phone), a double ink rule under the row; then a `TapGroup` `box` toggle, + Boxes or + Funds, and Clear counts. The toggle is the same `mode` as the sim's Resources to use, owned by `OutpostPage.vue` (`outpost.ts#MODES`, `readMode`, key `shiniri.outpost.useBoxes`): picking one moves the other, and + Boxes on the sim's In hand turns it to + Boxes. Clear counts zeroes every count and turns into Undo clear until the next edit.

### Detail: Screenshot reading

Screenshot read (ADR 0026): "Read a screenshot" at the foot of the Boxes note opens the shared
`components/ScreenshotDialog.vue` with `services/outpost/readCases.ts`, which reads the game's
Inventory, Consumable tab, from PC or phone, cropped or not. It finds the grid from the saturated
rarity bars under every slot (`findSlots`; scale is the pitch over `REF_PITCH`, never the height),
names each slot's case by its art and frame (`kinds`, the resource and size group) and its label
(`hours`, within the group), skips other items, and reads "xN" with a right-to-left beam search over
glyph templates (`decodeCount`). `countBand` first raises everything darker than `FLOOR` to it, which
flattens the case art behind the near-white digits, so one set of glyphs serves every case size; after
changing it, regenerate the templates. Matched cases must follow `ORDER` in consecutive slots. Any unclear
case, size or glyph, or a break in order, fills nothing and the dialog keeps the reason. A good read
sets only `counts[resource][hours]` of the cases seen (a case you own none of doesn't show, so the
rest keep theirs) and says so under the button ("Filled 13 cases; 5 cases not in the shot kept
their counts."). Challenger boxes and funds are never read. Templates: `caseTemplates.ts`, generated
by `ui/scripts/cut-case-templates.ts` from the shots in `ui/scripts/case-shots/` (labels in
`ui/scripts/caseShots.ts`, which `readCases.test.ts` also pins).

### Detail: Typed numbers

Every typed number is whole and bounded (`outpost.ts#wholeUpTo`, `toLevel`: levels 1-9999, boxes up to
1,000,000, stock up to 1e13). Empty, negative or fractional input reads as none or the floor, and on
blur the field is reset to the kept value (`settle`). Stored counts and the goal are cleaned on read
(`cleanCounts`, `readLocal`), and `localStorage` failures are swallowed (`saveLocal`). Tests:
`outpost.test.ts`, "typed numbers".

Every count field (box sizes, Challenger, CG supply, growth sets, and the sim's in-hand fields) is
`CountInput.vue`: a `v-model` that keeps a whole count up to its `max` and settles the field on
blur, so a page binds `counts[r][h]` directly and has no setters.

### Resource gen

- No per-hour block: the "each" figures under the counts carry it.
- Resources read core dust, battle data, credits everywhere (`RESOURCES`), so the Challenger inputs,
  which exist for the first two only, sit side by side under those columns and the one blank cell
  is credits, at the end of the row. When several are short, the level-up's `stoppedBy` is the
  first of them in that order.
- Every hint under a count (boxes, Challenger, CG supply) is `EachHint.vue`: the currency
  icon of what one box pays out, then the number, no word. The icon and number are
  `CurrencyAmount.vue`, which the growth-set rows reuse (with the currency name as the icon's alt
  text). The crate icons (`caseArt`) mark the boxes and column heads; amounts carry the currency
  icon (`currencyArt`).
- Mock mode seeds `Metadata` and a Profile `outpostLevel` of 747.

### Gotchas and gaps

- The case templates are learned from four shots and tested on the same four, so the tests pin them
  rather than prove they generalise; each stage was checked leave-one-shot-out while it was built.
  A new sample that reads wrong: add it to `case-shots/` and `caseShots.ts`, rerun the cut script.
- The shots in `case-shots/` are cropped to their first slot rows (3.2 MB for the four), and the phone
  ones are PNG copies of the phone's JPEGs, because the cut script's decoder reads PNG only. The
  browser reads either. Slot numbers in `caseShots.ts` count from the crop's top-left slot.
- The Challenger inputs are placed by `Object.keys(CHALLENGER)`, so that object's key order (core
  dust, then battle data) must match the order of `RESOURCES` or the inputs land under the wrong
  columns. Nothing enforces it.
- The page, its tabs and the screenshot read are tested in `OutpostPage.test.ts`, and the chart in `LevelChart.test.ts`.
- The box images (`ui/public/img/items/cases/`: `challenger_box`, `cg_supply_box`, `growth_set_box`)
  have no entry in `docs/cdn-map.md`, and `cg_supply_box.webp` is currently a byte copy of
  `challenger_box.webp`.
