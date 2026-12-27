# Sheet formulas the app depends on

These formulas live only in the Google Sheet (the gacha spreadsheet). No code writes them. The code
reads their output: `AllPulls` `copy` is read by `checkOvercores` (`ui/src/services/overcore/overcore.ts`),
and the Stats facts read `AllPulls`, `AcquisitionLog` and `DupeTracker`.
The text below is copied from the 2026-11 specs, now archived in `plans/archive/`, so it is **the last
known version, not the live one**. Check it against the sheet before relying on it.

Stale names since the rename (`decisions/0004-sheet-names-one-cutover.md`): headers `name`/`ssr` are
now `nikke`; tabs `Molds`, `SpareBody`, `Other` are now `Mold`, `Exchange`, `Extra`; `Overcored` is now
`Overcore` with headers `date, source, nikke, manufacturer, notes`. `Overcore` `source` values are the current
names (the owner tidied the old rows), and `AllPulls` compares them as they are. A renamed header on `AllPulls`, `RosterLog` or `Overcore`
breaks these formulas without an error in the app.

## AllPulls

### Baseline and `copy`

- The baseline date is the earliest `date` in `RosterLog` (the first `watch` run with it,
  2026-11-21 in the test copy).
- A Nikke's baseline copies is its `copies` in the first `RosterLog` row dated on the baseline date,
  matched on `name`. A Nikke with no such row starts at 0. This covers Nikkes first pulled after the
  baseline: their own first RosterLog row comes later and must not count as the baseline.
- `copy` = baseline copies + the number of this Nikke's AllPulls rows dated after the baseline date,
  up to and including this row in AllPulls order.

### Formula

Checked on the test copy (counts, spook, copy and isOvercore). Pulls dated on or before the RosterLog baseline get a blank `copy`, and
their `isOvercore` counts back from `Overcored` (see `2026-11-21-overcore-history-dupetracker-design.md`;
66 of 66 Overcored rows matched on the test copy). A `LEN(...)` bound with `LET` evaluates as one
value, not an array, so each `FILTER` keeps its own `LEN(Overcored!C2:C)`.

```
=LET(
  ex, LAMBDA(src, d, l, rate, hasRate, LET(
    k, FILTER(HSTACK(d, l, rate), LEN(l)),
    ns, IFERROR(ARRAYFORMULA(SPLIT(CHOOSECOLS(k, 2), ", ", FALSE)), ""),
    at, LAMBDA(col, TOCOL(MAKEARRAY(ROWS(ns), COLUMNS(ns), LAMBDA(r, c, INDEX(k, r, col))))),
    nm, MAP(TOCOL(ns), LAMBDA(x, TRIM(x))),
    dt, MAP(at(1), LAMBDA(x, IF(ISTEXT(x), DATEVALUE(x), x))),
    sp, MAP(nm, at(3), LAMBDA(n, r, IF(OR(NOT(hasRate), r = ""), "", ISNA(XMATCH(n, SPLIT(r, ", ", FALSE)))))),
    FILTER(HSTACK(dt, nm, MAP(nm, LAMBDA(x, src)), sp), LEN(nm))
  )),
  all, VSTACK(
    ex("Social", Social!A2:A, Social!D2:D, Social!A2:A, FALSE),
    ex("Event", Event!A2:A, Event!H2:H, Event!B2:B, TRUE),
    ex("Ordinary", Ordinary!A2:A, Ordinary!F2:F, Ordinary!A2:A, FALSE),
    ex("Mold", Mold!A2:A, Mold!E2:E, Mold!A2:A, FALSE),
    ex("Exchange", Exchange!A2:A, Exchange!B2:B, Exchange!A2:A, FALSE),
    ex("Extra", Extra!A2:A, Extra!H2:H, Extra!D2:D, TRUE)),
  s, CHOOSECOLS(SORT(HSTACK(all, SEQUENCE(ROWS(all))), 1, TRUE, 5, TRUE), 1, 2, 3, 4),
  n, ROWS(s), names, CHOOSECOLS(s, 2), dates, CHOOSECOLS(s, 1),
  b, MIN(FILTER(RosterLog!A2:A, LEN(RosterLog!C2:C))),
  bn, FILTER(RosterLog!C2:C, RosterLog!A2:A = b),
  bc, FILTER(RosterLog!D2:D, RosterLog!A2:A = b),
  cp, MAP(SEQUENCE(n), LAMBDA(i, IF(INDEX(dates, i) <= b, "",
    IFNA(XLOOKUP(INDEX(names, i), bn, bc), 0)
      + SUMPRODUCT((SEQUENCE(n) <= i) * (names = INDEX(names, i)) * (dates > b))))),
  srcs, CHOOSECOLS(s, 3),
  od, MAP(FILTER(Overcore!A2:A, LEN(Overcore!C2:C)), LAMBDA(x, IF(ISTEXT(x), DATEVALUE(x), x))),
  on, MAP(FILTER(Overcore!C2:C, LEN(Overcore!C2:C)), LAMBDA(x, TRIM(x))),
  of, MAP(FILTER(Overcore!B2:B, LEN(Overcore!C2:C)), LAMBDA(x, TRIM(x))),
  oc, MAP(SEQUENCE(n), LAMBDA(i, IF(INDEX(cp, i) <> "", INDEX(cp, i) > 11, LET(
    d, INDEX(dates, i), nm, INDEX(names, i), sr, INDEX(srcs, i),
    SUMPRODUCT((SEQUENCE(n) > i) * (dates = d) * (names = nm) * (srcs = sr))
      < SUMPRODUCT((od = d) * (on = nm) * (of = sr)))))),
  VSTACK({"date", "nikke", "source", "spook", "copy", "isOvercore"}, HSTACK(s, cp, oc))
)
```

## DupeTracker

### What it shows

One formula in `DupeTracker!A1`, header included. The owner clears the old contents by hand.

| header     | value                                                                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nikke`    | each distinct `name` in RosterLog                                                                                                                                            |
| `copies`   | `copies` of its last RosterLog row (lowest on the sheet)                                                                                                                     |
| `expected` | MIN(its last `copy` in AllPulls, 11). If its last pull is on or before the baseline (blank `copy`) or it has no pull, its baseline copies (0 when it's not in the baseline). |
| `unused`   | `expected` − `copies`                                                                                                                                                        |

- Only Nikkes with `unused` ≠ 0 are listed, biggest `unused` first. Positive means a dupe is waiting
  in the inventory. Negative means the roster grew without a logged pull.
- With nothing to list, the tab shows only the header.
- AllPulls is sorted by date, so a Nikke's last AllPulls row is its latest pull.

### Formulas

Checked on the test copy, 2026-11-21.

**AllPulls:** the full formula, with the new `oc`, is in `2026-11-21-allpulls-formula-design.md`.
Result: 66 TRUE (every Overcored row matched), and the one surplus group
(`2026-05-11 Privaty: Unkind Maid`, Molds) flags its later copy.

**DupeTracker `A1`:** 200 Nikkes computed, `expected` = `copies` for all of them, so only the
header shows. Array arithmetic like `exp - cur` inside `LET` evaluates as one value, so the
difference goes through `MAP`.

```
=LET(
  rc, RosterLog!C2:C, rd, RosterLog!D2:D, ra, RosterLog!A2:A,
  b, MIN(FILTER(ra, LEN(rc))),
  nikkes, UNIQUE(FILTER(rc, LEN(rc))),
  bn, FILTER(rc, ra = b), bc, FILTER(rd, ra = b),
  cur, MAP(nikkes, LAMBDA(nm, XLOOKUP(nm, rc, rd, , 0, -1))),
  exp, MAP(nikkes, LAMBDA(nm, LET(
    last, XLOOKUP(nm, AllPulls!B2:B, AllPulls!E2:E, "", 0, -1),
    MIN(IF(last = "", IFNA(XLOOKUP(nm, bn, bc), 0), last), 11)))),
  t, HSTACK(nikkes, cur, exp, MAP(exp, cur, LAMBDA(e, c, e - c))),
  VSTACK({"nikke", "copies", "expected", "unused"},
    IFERROR(SORT(FILTER(t, CHOOSECOLS(t, 4) <> 0), 4, FALSE), {"", "", "", ""}))
)
```

## AcquisitionLog

### N, the copy count

N = MAX of:

- the Nikke's latest `RosterLog` `copies` (its lowest row on the sheet), and
- DupeTracker's `expected`: MIN(its last `copy` in AllPulls, 11), or its baseline copies when its
  last pull is on or before the baseline or it has no pull (0 when it's not in the baseline).

The second covers a pull saved before `watch` next updates RosterLog. The first covers pulls that
were never logged; those end up as `?`.

### Filling the slots (reverse lookup)

- Take the Nikke's AllPulls rows with `isOvercore` not TRUE (an overcore adds no copy), in AllPulls
  order.
- The latest goes in slot N, the one before it in N−1, and so on down. Pulls that don't fit below
  slot 1 (more logged pulls than copies) are dropped, oldest first.
- Slots from 1 up to the lowest filled slot that have no pull: `?` (unknown copies).
- Slots above N: blank.

### Formula

```
=LET(
  dbN, NikkeDatabase!B2:B, dbR, NikkeDatabase!C2:C, dbD, NikkeDatabase!J2:J,
  rlD, RosterLog!A2:A, rlN, RosterLog!C2:C, rlC, RosterLog!D2:D,
  apD, AllPulls!A2:A, apS, AllPulls!B2:B, apSrc, AllPulls!C2:C, apCp, AllPulls!E2:E, apOc, AllPulls!F2:F,
  b, MIN(FILTER(rlD, LEN(rlN))),
  bN, FILTER(rlN, rlD = b), bC, FILTER(rlC, rlD = b),
  names, UNIQUE(FILTER(rlN, LEN(rlN))),
  cur, MAP(names, LAMBDA(n, XLOOKUP(n, rlN, rlC, 0, 0, -1))),
  own, FILTER(names, XLOOKUP(names, dbN, dbR, "") = "SSR", cur > 0),
  rel, MAP(own, LAMBDA(n, LET(d, XLOOKUP(n, dbN, dbD, ""), IF(ISNUMBER(d), TEXT(d, "yyyy-mm-dd"), TRIM(d))))),
  list, SORT(HSTACK(own, rel), 2, TRUE),
  head, VSTACK(
    {"nikke", "confidence", "releaseDate", "firstCopy", "lb1", "lb2", "lb3", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "totalCopies", "untracked", "tracked"},
    HSTACK("", "", "", SEQUENCE(1, 11), "", "", "")),
  REDUCE(head, SEQUENCE(ROWS(list)), LAMBDA(acc, i, LET(
    n, INDEX(list, i, 1),
    lastCp, XLOOKUP(n, apS, apCp, "", 0, -1),
    expected, IF(lastCp = "", IFNA(XLOOKUP(n, bN, bC), 0), MIN(lastCp, 11)),
    nn, MAX(XLOOKUP(n, rlN, rlC, 0, 0, -1), expected),
    pulls, IFERROR(FILTER(TEXT(apD, "yyyy-mm-dd") & CHAR(10) & apSrc, apS = n, NOT(apOc = TRUE)), ""),
    p, IF(INDEX(pulls, 1) = "", 0, ROWS(pulls)),
    tracked, MIN(p, nn),
    untracked, nn - tracked,
    slots, MAKEARRAY(1, 11, LAMBDA(r, k, IF(k > nn, "",
      IF(p - (nn - k) < 1, "?", INDEX(pulls, p - (nn - k)))))),
    VSTACK(acc, HSTACK(
      n,
      IFS(untracked = 0, "Perfect", untracked <= 2, "Good", untracked <= 5, "Approx", TRUE, "Unknown"),
      INDEX(list, i, 2),
      slots, nn, untracked, tracked))
  )))
)
```

## CostumeDatabase

### `priceUsd`

Column I, formula in `I2` (the owner's column, right of the contract columns; pasted by the owner 2026-11-27).
`source` (E) decides the price. Anything not listed, blank included, is `Free`, so the column mixes numbers
and text. Typing a value below `I2` breaks the whole column: change `source` or the formula instead.

```
=ARRAYFORMULA(IF(A2:A="", "", IF(E2:E="Costume Gacha", 59.94, IF(E2:E="Cash Shop", 14.99, IF((E2:E="Mission Pass")+(E2:E="Event Pass"), 19.99, "Free")))))
```

## EquipState and EquipCompare

Journal sheet, formula only. `EquipLog` is written by `watch` (raw tiers and `corp` numbers, ADR 0011).
`NikkeDatabase` in the journal sheet is a mirror tab: `A1` holds
`=IMPORTRANGE("<GACHA_ID>", "NikkeDatabase!A:L")` (`<GACHA_ID>` is the gacha spreadsheet id; the first
use needs "Allow access"). Nothing writes to it, so the owner's hand edits in the gacha sheet flow
through. If the import fails, `EquipState` shows empty manufacturers, not wrong ones.
Slot names: API head, arm, torso, leg are sheet `Helmet`, `Gloves`, `Torso`, `Boots`.
`NikkeDatabase` spells manufacturers in capitals; `PROPER` and the case-insensitive `=` cover that.

### EquipState `A1`

One row per NIKKE, from its last `EquipLog` row. Each piece reads `<manufacturer>-<class>-<slot>`:
T10 takes the wearer's manufacturer and class; T9 takes the manufacturer from `corp` (1 Elysion,
2 Missilis, 3 Tetra, 4 Pilgrim, 7 Abnormal), and `none-<class>-<slot>` when `corp` is 0; tier 8 or
lower, or an empty slot, reads `low`.

```
=LET(
  c, EquipLog!B2:B, nikkes, UNIQUE(FILTER(c, c<>"")),
  last, LAMBDA(col, MAP(nikkes, LAMBDA(n, XLOOKUP(n, c, col, , 0, -1)))),
  manu, MAP(nikkes, LAMBDA(n, PROPER(XLOOKUP(n, NikkeDatabase!A2:A, NikkeDatabase!D2:D, "")))),
  cls, MAP(nikkes, LAMBDA(n, XLOOKUP(n, NikkeDatabase!A2:A, NikkeDatabase!E2:E, ""))),
  pc, LAMBDA(t, k, s, MAP(last(t), last(k), manu, cls, LAMBDA(tier, corp, m, cl,
    IF(tier=10, m&"-"&cl&"-"&s,
      IF(tier=9, IF(corp=0, "none", XLOOKUP(corp, {1,2,3,4,7}, {"Elysion","Missilis","Tetra","Pilgrim","Abnormal"}))&"-"&cl&"-"&s,
        "low"))))),
  VSTACK({"nameCode","nikke","helmet","gloves","torso","boots"},
    HSTACK(nikkes, last(EquipLog!C2:C),
      pc(EquipLog!D2:D, EquipLog!E2:E, "Helmet"), pc(EquipLog!F2:F, EquipLog!G2:G, "Gloves"),
      pc(EquipLog!H2:H, EquipLog!I2:I, "Torso"), pc(EquipLog!J2:J, EquipLog!K2:K, "Boots"))))
```

### EquipBaseline (hand-filled)

Journal sheet, created by hand (`decisions/0012-equip-baseline-snapshot.md`). It records what you owned
before `Gear` logging started, so `EquipCompare` `haul` is not short by those pieces. Layout:

- `G1` `asOf`, `H1` a date (date picker). The day you counted. Fill it at the end of a day, after
  logging everything for that day: rows dated on or before `asOf` are replaced by your count, rows
  after it add on top.
- `A1:F1` headers `manufacturer`, `class`, `slot`, `inventory`, `worn`, `unrecorded`.
- `A2` the 60 keys, in the same order as `EquipCompare`; you type only `D2:E61`:

```
=LET(i, SEQUENCE(60, 1, 0), HSTACK(
  MAP(i, LAMBDA(i, INDEX({"Elysion";"Missilis";"Tetra";"Pilgrim";"Abnormal"}, INT(i/12)+1))),
  MAP(i, LAMBDA(i, INDEX({"Attacker";"Defender";"Supporter"}, MOD(INT(i/4),3)+1))),
  MAP(i, LAMBDA(i, INDEX({"Helmet";"Gloves";"Torso";"Boots"}, MOD(i,4)+1)))))
```

- `inventory`: the game's inventory count for that manufacturer, class and slot. T10 is never in the
  inventory (it is a worn, evolved T9), so this is all T9.
- `worn`: that day's `EquipCompare` `equipped`, copied as values (it counts worn T10 under the wearer's
  manufacturer).
- `F1` `unrecorded`, `F2` below: your count minus what `Gear` and `Furnace` say you had by `asOf`.
  Positive is pieces you own that were never logged; negative is more logged than you own (a piece was
  lost or a row is wrong, so the "nothing lost" assumption fails there). `=SUM(F2:F61)` is the total.

```
=LET(gear, Gear!A2:E, fur, Furnace!A2:H, asOf, $H$1,
  upto, LAMBDA(col, MAP(col, LAMBDA(d, IFERROR(--d <= asOf, FALSE)))),
  ga, upto(INDEX(gear,,1)), fa, upto(INDEX(fur,,1)),
  MAP(A2:A61, B2:B61, C2:C61, D2:D61, E2:E61, LAMBDA(m, cl, s, i, w,
    i + w
    - SUMPRODUCT(ga*(INDEX(gear,,4)=m)*(INDEX(gear,,3)=cl)*(INDEX(gear,,5)=s))
    + SUMPRODUCT(fa*(INDEX(fur,,4)=m)*(INDEX(fur,,3)=cl)*(INDEX(fur,,5)=s))
    + SUMPRODUCT(fa*(INDEX(fur,,7)=m)*(INDEX(fur,,6)=cl)*(INDEX(fur,,8)=s)))))
```

- Assumes nothing was lost except `Furnace` sacrifices. Blank means 0; with `H1` blank `EquipCompare`
  behaves as before.

### EquipCompare `A1`

60 rows, one per `manufacturer`, `class`, `slot`: `haul` is the `EquipBaseline` `inventory` + `worn`,
plus the `Gear` rows with that triple dated after `asOf`, minus the `Furnace` sacrifices with it dated
after `asOf` (two per row; a Furnace result is already a `Gear` row). `equipped` is the
pieces in `EquipState` with it, `unused` is `haul` − `equipped`. Negative means equipped but never
logged and not in the baseline. `none` and `low` pieces count nowhere. Dates are real date cells (or
ISO text), so `--` reads either. The page reads this tab as a `TabSpec`.

```
=LET(
  gear, Gear!A2:E, fur, Furnace!A2:H, bl, EquipBaseline!A2:E, asOf, EquipBaseline!H1,
  after, LAMBDA(col, MAP(col, LAMBDA(d, IFERROR(--d > asOf, FALSE)))),
  ga, after(INDEX(gear,,1)), fa, after(INDEX(fur,,1)),
  idx, SEQUENCE(60, 1, 0),
  mm, MAP(idx, LAMBDA(i, INDEX({"Elysion";"Missilis";"Tetra";"Pilgrim";"Abnormal"}, INT(i/12)+1))),
  cc, MAP(idx, LAMBDA(i, INDEX({"Attacker";"Defender";"Supporter"}, MOD(INT(i/4),3)+1))),
  ss, MAP(idx, LAMBDA(i, INDEX({"Helmet";"Gloves";"Torso";"Boots"}, MOD(i,4)+1))),
  got, MAP(mm, cc, ss, LAMBDA(m, cl, s,
    SUMIFS(INDEX(bl,,4), INDEX(bl,,1), m, INDEX(bl,,2), cl, INDEX(bl,,3), s)
    + SUMIFS(INDEX(bl,,5), INDEX(bl,,1), m, INDEX(bl,,2), cl, INDEX(bl,,3), s)
    + SUMPRODUCT(ga*(INDEX(gear,,4)=m)*(INDEX(gear,,3)=cl)*(INDEX(gear,,5)=s))
    - SUMPRODUCT(fa*(INDEX(fur,,4)=m)*(INDEX(fur,,3)=cl)*(INDEX(fur,,5)=s))
    - SUMPRODUCT(fa*(INDEX(fur,,7)=m)*(INDEX(fur,,6)=cl)*(INDEX(fur,,8)=s)))),
  eq, MAP(mm, cc, ss, LAMBDA(m, cl, s, COUNTIF(EquipState!C2:F, m&"-"&cl&"-"&s))),
  VSTACK({"manufacturer","class","slot","haul","equipped","unused"},
    HSTACK(mm, cc, ss, got, eq, MAP(got, eq, LAMBDA(a, b, a-b)))))
```

Live on the real sheet and its copy since 2026-12-02. Baseline filled with `asOf` 2026-12-02: `unrecorded`
totals 128 and no row is negative, so the logs never contradict "nothing lost except `Furnace`
sacrifices". Before the fix below, the Abnormal rows were negative (-30 in all): `EquipLog` skipped
level-1 NIKKEs (such as 2B), so their worn pieces never reached `EquipState`. `watch` now logs them
(`openspec/specs/cli-watch-sheets/spec.md`).

Earlier check, on the formula before the baseline and before that fix (2026-12-02): 172 NIKKEs in
`EquipState` (28 `low`, 19 `none` pieces), haul total 905, equipped total 641, and
`Elysion Attacker Gloves` 21 / 21 / 0. These numbers are stale now.

## Metadata and BoxCalc (journal spreadsheet)

Unlike the sections above, these tabs are in the journal spreadsheet. The Outpost page
(`ui/src/pages/OutpostPage.vue`, `openspec/specs/ui-outpost/spec.md`) reads `Metadata!A:D`. `BoxCalc` is the
owner's older calculator. The Level-up sim tab reads `Y:AB` (`openspec/specs/ui-outpost/spec.md`).

### `Metadata` layout

Row 1 is a title per block and row 2 holds the headers, so data starts on row 3. Level `n` is row
`n + 2`. Levels 1-800 are filled.

| Columns | Block                                    | Notes                                                                                                                                                                                                                                                                                             |
| ------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `A:D`   | `level, credits_min, data_min, dust_min` | Base per-minute outpost rates, no research bonus. Formulas over `L:W`: `=P{r}/Q{r}/10000*60`, `=R{r}/S{r}/10000*60`, `=V{r}/W{r}/10000*60`.                                                                                                                                                       |
| `F:J`   | Tactics Academy                          | Per research step: name, cost, then the credit, data and dust bonus. Named range `AcademyTable`.                                                                                                                                                                                                  |
| `L:W`   | The game's raw table                     | `id, battle_box_level, main_stage_clear_count, reward_id, credit, time_credit, character_exp1, time_charexp1, user_exp, time_user_exp, character_exp2, time_charexp2`. Credits are `P` (time `Q`), battle data `R` (`S`), core dust `V` (`W`). Not a named range, but the `A:D` formulas read it. |
| `Y:AB`  | Synchro leveling requirements            | `level, credit, battledata, coredust`. Named range `LevelTable`.                                                                                                                                                                                                                                  |

`A:D` is the named range `OutpostDefenseTable`. The owner says these three are the only named ranges on the tab.
Rows for levels 701-800 were added by hand from allyourbase.gg's Outpost calculator, which has no
values for `L:W` columns `N`, `O`, `T` and `U`, so those are blank on those rows. Its numbers matched
the older rows exactly at levels 1 and 696-700, and the level-747 rates match the game.

### `BoxCalc`

Reads `OutpostDefenseTable`, `AcademyTable` and `LevelTable` with `MATCH`/`OFFSET`. `C1` is the outpost level,
typed by hand. The research modifier is `1 + the sum of AcademyTable bonuses` up to the level in `F1`;
fully researched it is 1.6 credits, 1.45 data, 1.45 dust. A box is `ROUNDDOWN(rate/min × modifier × 60 × hours)`.

Past level 700 it needs the owner to extend `OutpostDefenseTable` to row 802 and to set `C1` to the current
level (747 at the time of writing). The UI does not write to either.
