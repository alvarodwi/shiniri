# Outpost page (`/journal/outpost`)

Calculators for the passive-resource boxes (1H, 2H, 4H, 8H, 12H, 24H), the investment funds
(CG supply boxes and growth sets) and for synchro level-ups, plus the Level form. The calculators
write nothing to the sheet; the Level form writes `LevelLog` (`ui-journal.md`). Code: `ui/src/pages/Outpost.vue`,
`ui/src/components/outpost/` (`LevelUpSim.vue`, `CountInput.vue`, `CurrencyAmount.vue`,
`EachHint.vue`), `ui/src/services/outpost/outpost.ts` and `pace.ts`, `ui/src/components/level/LevelForm.vue`.

In-page tabs, **Resource gen**, **Level-up sim** and **Level**, in that order, opening on Resource gen; all
kept mounted (`v-show`) so typed values survive a switch. `?tab=<gen|sim|level>` opens one tab once and is
then dropped from the URL (like Raid's `?view=`); clicking a tab writes nothing to the URL. `/journal/level` and
`/level` redirect to `?tab=level`. `Outpost.vue` owns the outpost level, the box counts, the sheet reads and
the `levelStore` load (the form and the sim's Pace note share it); the sim only reads the counts, so boxes
set on Resource gen feed it. A failed Metadata read shows its error on the two calculator tabs only, so the
Level tab still logs.

Paperback layout (DESIGN.md): running head and chapter title, the tabs as `ChapterTabs` (a centred contents
line with a pencil underline). Field groups sit on `StickyNote`s in page order: on Resource gen the level and
level (yellow), the boxes (pink), challenger boxes (mint), investment funds (blue, the note
is the `<details>`) and the Total, a sticky `savebar` strip; on Level-up sim the goal and Resources to use (yellow, `TapGroup` `box`) and
the goal answer (pink), the Pace note (mint) and "Edit what you have" (blue, also the `<details>`), the reach line
inside the goal note. A 🎯 emoji sticker sits beside the goal number, a ⏳ beside the Pace note's date. Crate and box art are `sticker`s; inline currency icons (`CurrencyAmount`, `CurrencyLabel`)
are `sticker-sm`.

## Resource gen

- Rates come from the `Metadata` tab, columns `A:D` (`level`, `credits_min`, `data_min`,
  `dust_min`): base per-minute rates by outpost level, sheet formulas over the game table in
  `L:W`. Row 1 is a title and the headers are on row 2, so `readRates` finds the row whose first
  cell is `level` and checks the four headers verbatim. Levels 1-800 are filled. Layout and origin of
  the tab: `docs/sheet-formulas.md`, Metadata and BoxCalc.
- The level is the newest non-empty `Profile.outpostLevel` (`readLatest`), with an override field.
- No per-hour block: the "each" figures under the counts carry it.
- Tactics Academy is fixed at maxed: ×1.6 credits, ×1.45 battle data, ×1.45 core dust (`MAXED`). The
  research can't be undone in game, so it isn't read from the sheet.
- One box is `floor(perMin × mod × 60 × hours)`, rounded per box like BoxCalc's `ROUNDDOWN`, then
  × count. The test pins BoxCalc's level-700 figures. Checked in game at level 747: a 24H core dust
  box gives 2915, the same as the page.
- Resources read core dust, battle data, credits everywhere (`RESOURCES`), so the Challenger inputs,
  which exist for the first two only, sit side by side under those columns and the one blank cell
  is credits, at the end of the row. When several are short, the level-up's `stoppedBy` is the
  first of them in that order.
- Each resource has its own boxes, opened separately, so the counts are a grid: six sizes × three
  resources (`Counts`, by resource then hours), not one count per size. Total per resource is the sum
  over sizes. They are kept in `localStorage` (`shiniri.outpost.boxes`), per device. They are a
  scratchpad, not logged data.
- Challenger boxes are flat, not by hours: each is opened as 88,458 battle data or 16 core dust
  (`CHALLENGER`), whatever the outpost level. `Counts.challenger` holds how many you'd open as each,
  entered in a Challenger row of the Boxes grid (the label on its own line, then inputs under the
  core dust and battle data columns, none for credits), and `total` adds them to those two
  resources. Counts saved before it read as none.
- Investment funds are their own note under the Challenger boxes, folded shut until opened (a `.fold`
  `<details>` like the sim's "Edit what you have", style in `styles/app.css`): the boxes kept locked
  and opened together at a level-up event. Each opens into regular boxes, so a box from them is worth the matching case
  (same rate, same Tactics Academy modifier, no new constants). `Counts.supply` is how many CG supply
  boxes you'd open as each resource, entered under core dust, battle data and credits like the
  Challenger row: 1H core dust, 1H battle data or 3H credits (`SUPPLY_HOURS`). `Counts.growth` is how
  many growth sets of each size, one count per size, since a set gives one box of every resource at
  those hours; each row shows what one set gives per resource, led by the currency icon. Their worth is
  `fundsTotal`; `total` does not include it. Both counts live in the same `shiniri.outpost.boxes` key, and saves from
  before them read as none (`cleanCounts`).
- The Total is a sticky strip at the bottom of Resource gen (`savebar`, so the answer stays in view while counts are typed): headed Total and set like a ledger sum: each resource named small with its currency icon, its figure bold below (fluid, so nine digits fit a 320px phone), a double ink rule under the row; then a `TapGroup` `box` toggle, + Boxes or + Funds, and Clear counts. The toggle is the same `mode` as the sim's Resources to use, owned by `Outpost.vue` (`outpost.ts#MODES`, `readMode`, key `shiniri.outpost.useBoxes`): picking one moves the other, and + Boxes on the sim's In hand turns it to + Boxes. Clear counts zeroes every count and turns into Undo clear until the next edit.
- Every hint under a count (boxes, Challenger, CG supply) is `EachHint.vue`: the currency
  icon of what one box pays out, then the number, no word. The icon and number are
  `CurrencyAmount.vue`, which the growth-set rows reuse (with the currency name as the icon's alt
  text). The crate icons (`caseArt`) mark the boxes and column heads; amounts carry the currency
  icon (`currencyArt`).
- Every count field (box sizes, Challenger, CG supply, growth sets, and the sim's in-hand fields) is
  `CountInput.vue`: a `v-model` that keeps a whole count up to its `max` and settles the field on
  blur, so a page binds `counts[r][h]` directly and has no setters.
- Mock mode seeds `Metadata` and a Profile `outpostLevel` of 747.

## Inputs

Every typed number is whole and bounded (`outpost.ts#wholeUpTo`, `toLevel`: levels 1-9999, boxes up to
1,000,000, stock up to 1e13). Empty, negative or fractional input reads as none or the floor, and on
blur the field is reset to the kept value (`settle`). Stored counts and the goal are cleaned on read
(`cleanCounts`, `readLocal`), and `localStorage` failures are swallowed (`saveLocal`). Tests:
`outpost.test.ts`, "typed numbers".

## Level-up sim

- Costs are `LevelTable`, `Metadata!Y:AB` (`level, credit, battledata, coredust`), read by
  `readLevelCosts` the same way as the rates (header row found by its `level` cell, headers checked
  verbatim). Row N is the cost to go from synchro level N to N+1. A bad read shows an error in this
  tab only. Rows past 1000 are appended by the owner; no code change is needed.
- In hand: credits, battle data and core dust from the newest Profile row that has all three
  (`readLatest`), its date shown as ISO (the sheet returns a serial; `cellToIsoDate`). The synchro level is the newest non-empty `Profile.synchroLevel`.
  Every field can be typed over; none of it is saved.
- Order on the tab: goal level (with "You're at synchro level N.", or a note to type one when none
  is logged), the Resources to use toggle (`TapGroup`: In
  hand, + Boxes, + Funds, default In hand, the shared `mode`), the goal note, the
  reach remark, then a collapsed "Edit what you have" holding the synchro level and the three in-hand
  fields. The toggle is a ladder and picks what the goal note and the reach remark spend: the hand, the hand plus the box
  totals, or those plus the investment funds, all at the outpost level (boxes and funds count as
  nothing, with a hint, when there are no rates). The key once held `true` or `false`; a stored
  `true` reads as + Boxes.
- Goal level (`shiniri.outpost.goal` in `localStorage`, default the next multiple of 5 above the
  synchro level, `LevelUpSim.vue#nextMilestone`): `needFor`
  sums the costs up to it. One note answers it, goal first (pink, `LevelUpSim.vue`): "Level N" (the number in the mincho at
  chapter-title scale), a bold verdict ("Short on all three.", "Short on Battle Data.", "You have
  enough."; a shortfall gets a wavy ink underline, like Equip's "unlogged"), then one row per
  short resource only: the missing amount, and under it the resource's crate sticker (`caseArt`)
  with "≈ 13 1H boxes" ("more 1H boxes" once boxes or funds are already counted; `oneHourBoxes`,
  rounded up, hidden without rates or when a 1H box is worth 0). Covered resources share one line
  ("Credits covered.", or the spare amounts when all three are). No error colour: the verdict says
  short. "Show the working" folds a Need table with In hand, then Boxes and Funds columns as far as the mode reaches.
- "Edit what you have" starts open when there is no synchro level or no full snapshot.
- Reach line: `levelUps` walks the table from the synchro level, paying all three resources
  per level, and stops at the first level it can't pay (`stoppedBy`) or when the table has no row.
  It sits in the goal note under the verdict (also under the goal note's empty states): two lines,
  where you stop ("What you have now gets you to level 810 (+7).", "with the boxes", "with boxes and funds" by mode, or "…leaves you at level 803.")
  and why ("Credits runs out first.", the name kept unbroken, or "The level table ends there.").
- Mock mode seeds `Y:AB` on the same `Metadata` rows (levels 800-806) and a Profile `synchroLevel`.

## Pace (on Level-up sim)

Time, from the level-up pace (GLOSSARY.md). Pure logic in `services/outpost/pace.ts`, tests in
`pace.test.ts`; milestones are `levelStore.history`, so a save on the Level tab moves it at once.

- `levelPace`: days per synchro level over the last 90 days, counted as the Level-up pace fact counts it
  (`levelFacts.ts#daysPerLevel`, exported for this; the milestone before the window is its start), else all
  time.
- Projections start from the last LevelLog milestone (level and date), as the sheet's own estimate
  does, and stop at 200 levels (`MAX_LEVELS`): `goalDate` (`Math.round`ed to a day, so it can sit a
  day after the sheet's, which truncates), `levelBy` (whole levels), `paceHorizon` (the by-date
  field's max). The Profile or typed synchro level never moves a date; it only sets the reach line
  and the default goal. Today is `gameDay`, read again when the page becomes visible
  (`useDocumentVisibility`).
- `behind` counts from the last milestone too: expected = its level + whole levels since its date.
  An unlogged level-up reads as behind until it is logged (the Profile reading's date is when
  `watch` read it, not when the level landed).
- Pace note (mint, shown when there is a synchro level), headed like the goal note: an `h3` with
  "Around 21 Dec" (the day in the mincho at chapter-title scale; a date in another year shows the
  year instead of "Around") and a ⏳ sticker, then a bold verdict: "3 behind pace." (two or more,
  wavy ink underline), "Due a level-up." (one; levels land in jumps), "Right on pace." or "About N
  ahead of pace.". Under it "Level 810 at your pace, in ~9 days." ("…overdue by N days." once the date
  has passed; "…is too far out to guess." past the cap) and, when behind, "About 819 by now; your stock covers 2." (the reach line's levels
  under the current mode, never more than are behind). Then the pencilled pace ("≈ 1.9 days a level,
  last 90 days."), the By date field (`shiniri.outpost.byDate`, default today + 30, a stored day
  before today reads as the default) and "By 11 Jan 2027, around level 821.".
- Without a head the note keeps a small "Pace" label: "Reading the level log…" while `levelStore`
  loads, its error on a failed read, "Log two level-ups to see a pace." with fewer than two milestones.
- Dates carry the year (`levelStore.ts#prettyDate`).

## Gotchas and gaps

- The Challenger inputs are placed by `Object.keys(CHALLENGER)`, so that object's key order (core
  dust, then battle data) must match the order of `RESOURCES` or the inputs land under the wrong
  columns. Nothing enforces it.
- The mock's last milestone is older than today, so the mock shows "N behind pace"; the
  other verdicts and the loading and error states are covered by `pace.test.ts` or checked by hand.
- Not covered by tests: the stored `true` to `'boxes'` migration of the toggle key, `nextMilestone`
  and `Outpost.vue#growthWorth`. The pages and components are checked by hand in mock mode.
- The box images (`ui/public/img/items/cases/`: `challenger_box`, `cg_supply_box`, `growth_set_box`)
  have no entry in `docs/cdn-map.md`, and `cg_supply_box.webp` is currently a byte copy of
  `challenger_box.webp`.
