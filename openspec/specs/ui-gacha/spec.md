# UI forms: Gacha

## Purpose

The Gacha-group forms: the six pull forms on the Pulls page, Overcore and Spending. The read-only
Costumes and Banners pages are in `ui-costumes-banners/spec.md`. The balance previews are in `ui-gacha-balances/spec.md`. Shared store shape, save rules and pieces are in `ui-pages/spec.md`; the Pulls page itself is in
`ui-navigation/spec.md`. All paths are under `ui/src/`.

Paperback layout (DESIGN.md), on all six pull forms: centred chapter title, then three
`StickyNote`s in page colour order: yellow says when (and what kind), pink says how much, mint holds
the Nikke picker and notes. Social: the date; pulls and the social-points hint; the SSR picker, its
count and notes. Event: the date; the rate-up with its Live banner / All Nikke `underline` toggle, then
the banner type (a select of the sheet's verbatim values, Regular by default), the pull spend and its
side-effect previews; the SSR picker, its count and notes. Ordinary: the date; the pull spend and
its side-effect previews; the SSR picker, its count and notes. Mold: the date, the mold (a select of Purple,
HQ, Elysion, Missilis, Tetra, Pilgrim (`MOLD_FAMILIES`); Purple Mold, the first, by default) and Normal or Perfect (`box` label taps;
Perfect is disabled on Purple, and moving to Purple falls back to Normal); opens and the shard previews; the SSR picker, its
count, its warnings and notes. Exchange: the date and source (a select, Gold Mileage by default, with the picked currency's icon
inside the field); copies and
the mileage preview; the target, the stage outcome, the Overcore warning and notes. Extra: the date
and type (a select, Welfare Unit by default); Info plus
gems and pulls (Guaranteed SSR) or copies (Welfare), or for Free Pulls the rate-up with its Live
banner / All Nikke `underline` toggle; the SSR picker and count (Guaranteed), the one hit (Free
Pulls) or the Nikke (Welfare), and notes. The last save is a pencilled apricot note and the Overcore
remark a pencilled blue one.

Spending has the same three notes for every purchase type: the date and type side by side (a select
that starts on a disabled "Pick a type"; picking prefills its prices); both prices and a labelled
Platform row (`box` taps, one left-aligned line); the type's own fields (SSR, Month or Package name;
none for Monthly Pass), Notes and, for Monthly Pass only, the package-name line. A price hint line
keeps its height, an invalid price gets a dashed border, and an IDR under 1000 gets a "missing zero?"
hint without blocking Save. The disabled Save names the first missing thing. The last save is the
apricot note, eased into view after a beat when it is off screen.

## Requirements

### Requirement: Several entries per day

Pull forms and Spending SHALL accept several entries for one day.

Pull forms and Spending have no duplicate guard: several entries per day are normal.

#### Scenario: Second entry

- **WHEN** an Event row for the date exists
- **THEN** another one can be saved

### Requirement: Overcore rows

Every copy from the 12th on SHALL get an `Overcore` row in the same save.

#### Scenario: Error in AllPulls

- **WHEN** a `copy` cell holds an error
- **THEN** the save is aborted

#### Scenario: Before the baseline

- **WHEN** the entry's date is on or before the `RosterLog` baseline
- **THEN** no `Overcore` row is written

### Requirement: Pools by source

Each form SHALL offer only the SSRs its source can give.

#### Scenario: Mold changed

- **WHEN** the mold type changes after a pick
- **THEN** picks outside the new pool are dropped

#### Scenario: Bonus Recruit

- **WHEN** the Exchange source is `Bonus Recruit`
- **THEN** only Liter, Naga, Alice, Tia, Helm, Moran and Mast: Romantic Maid are offered, and no mileage preview is shown

### Requirement: Event rate-up

The Event form SHALL narrow the rate-up to the banners live on the entry date.

#### Scenario: One live banner

- **WHEN** exactly one banner is live and none was picked by hand
- **THEN** it is filled in and the form is not dirty

#### Scenario: No banner data

- **WHEN** `banners.json` is missing or has none for the date
- **THEN** every SSR is offered

### Requirement: Banner type

The banner type SHALL follow the rate-up's own flags and release month.

#### Scenario: Out-of-season rerun

- **WHEN** a summer unit reruns in December
- **THEN** the type stays its summer one

#### Scenario: Hand override

- **WHEN** the owner picks a type by hand
- **THEN** it is kept until the rate-up changes

### Requirement: Pull spend

Tickets SHALL pay for pulls first and gems SHALL pay the rest.

#### Scenario: More tickets than pulls

- **WHEN** the tickets typed exceed the pulls
- **THEN** they are capped at the total

#### Scenario: Odd gem amount

- **WHEN** the gems aren't a multiple of 300
- **THEN** the entry can't be saved

### Requirement: Exchange copies

An exchange SHALL write one row per copy and warn past C7.

Exchange writes one row per copy (1 to `MAX_COPIES`) and only the last row carries the note, as does
Other. Before save it previews the target's stage now and after (`outcome` in `exchangeStore`,
`stageOf` in `overcore.ts`), from `readCopyStarts` read on load, and warns when copies go past C7.
A failed read only hides the preview; Save re-reads both tabs.

#### Scenario: Preview read fails

- **WHEN** the copy starts can't be read
- **THEN** the preview is hidden and Save still works

### Requirement: Extra pulls

A Free Pulls entry SHALL be one row with a rate-up and exactly one hit.

#### Scenario: No hit

- **WHEN** a free pull gave nothing
- **THEN** it can't be logged

### Requirement: Spending

A purchase SHALL belong to its WIB calendar day, with strictly checked prices.

#### Scenario: Separator typed

- **WHEN** the owner types `79.000` as rupiah
- **THEN** it is rejected, not saved as 79

#### Scenario: Type changed

- **WHEN** the prices are the old type's untouched fill
- **THEN** they become the new type's last prices

### Requirement: Guaranteed SSR hits

A `Guaranteed SSR` entry SHALL accept any number of SSRs, including none.

#### Scenario: Step Up with no SSR

- **WHEN** Info, 31 pulls and 6600 gems are filled in and no SSR is picked
- **THEN** one row is saved with `totalSsr` 0 and a blank `ssrDetails`

#### Scenario: Pulls missing

- **WHEN** the pulls are blank or 0
- **THEN** the entry can't be saved

### Requirement: Info suggestions

For `Guaranteed SSR`, Info SHALL suggest the New Year Step Up and selector box texts, while any other text can still be typed. A December date SHALL suggest the next year.

#### Scenario: January entry

- **WHEN** the type is `Guaranteed SSR` and the date is 2027-01-01
- **THEN** Info suggests `Step Up 2027` and `New Year SSR Selection Box 2027`

#### Scenario: Last game day of the year

- **WHEN** the date is 2026-12-31
- **THEN** the suggestions carry 2027

#### Scenario: Other type

- **WHEN** the type is `Welfare Unit` or `Welfare Pass`
- **THEN** Info suggests nothing

#### Scenario: Suggestion picked

- **WHEN** a suggestion is picked
- **THEN** only Info changes

## Notes

### Detail: Overcore rows

Overcore: from copy 12 (past C7) each copy gets an `Overcore` row. The start copy comes from the sheet's
`AllPulls` (`copy`) and `RosterLog` tabs, both read-only here. An error cell in `AllPulls`
(`copy`) throws and aborts the save, so no row is skipped silently. `overcore.test.ts`.

Overcore: `findOvercores` returns nothing when RosterLog has no baseline, or the date is on or before
it. One remark is built from the worst level and names all the overcores in a save. An overspec adds
`OVERSPEC_LINE` and does not raise the level. Header errors from the reads name the tab.

### Detail: Pools by source

Pools by source (`ssrPool`, from the `overspec` and `limited` columns): Ordinary, Other (Extra) and
Exchange Silver Mileage allow overspec, not limited; Social allows neither; Exchange Gold Mileage
and Spending allow both. The Pilgrim molds give every non-limited overspec SSR, the other molds none.
A Union Chip gives only `LIBERATION_UNITS` (`Sin`, `Quency`, `Guilty`, `Nihilister`), by exact name
(`types/exchange.ts`). Bonus Recruit gives only `BONUS_RECRUIT_UNITS` (`Liter`, `Naga`, `Alice`, `Tia`,
`Helm`, `Moran`, `Mast: Romantic Maid`), also by exact name: a fixed list, edited when the game changes
it. Its cap of 14 exchanges is not enforced. Changing the mold type or source prunes picks outside the new pool
(`setMoldType`, `setSource`).

The Mold page picks a family (`MOLD_FAMILIES`) and Normal or Perfect, and `moldType` turns the pair into
the sheet string; Purple has no Perfect. Yellow Mold is retired: not pickable, but it stays in
`MOLD_TYPES` and the stats tables so old rows still read.

### Detail: Event rate-up

Event has two pools. The rate-up one (`pool`) is every SSR, Abnormal included. It is narrowed to the
NIKKEs whose banner is live on the entry date (`liveOn` in `services/banner/banners.ts`, matched by
`resourceId`, from `banners.json`), with a Live banner / All Nikke `TapGroup` (`showAll`, shown only
while a live banner narrows the pool). The picked rate-up always stays in the pool. A date with no
banner, or no `banners.json`, leaves the pool whole. With exactly one live banner `autofill` picks
the rate-up, unless one was picked by hand; `autoName` is that filled-in value and does not make the
form dirty.

### Detail: Banner type

The banner type follows the rate-up: `bannerTypeOf` in `services/event/eventPool.ts` reads the
unit's own flags (Abnormal, then `limited` + `overspec` + `releaseDate` month via `SEASONS`, then
`overspec`, else Regular; an empty rate-up is Regular). The release month, not the entry date,
decides the season, so an out-of-season rerun keeps its type. A hand pick sets it, and so does an
`autofill` that changes the rate-up; the type of `autoName` is not dirty. The select is a hand
override for a banner the rules don't know, kept until the rate-up changes. A unit not yet flagged
in NikkeDatabase comes out Regular. Tests: `eventPool.test.ts` (`bannerTypeOf`),
`eventStore.test.ts`. The SSR list (`listPool`,
`canDrop` in `services/event/eventPool.ts`) is the non-limited SSRs, the chosen rate-up, and on
`Winter Limited`, `Summer Limited` and `Summer Pilgrim Limited` banners the limited units of that
season from earlier years, told by the `releaseDate` month (December, June to August) and
`overspec`. Changing the rate-up, type or date prunes picks, by the unit's own flags, so an unloaded
database wipes nothing.

### Detail: Pull spend

`PullSpend` turns pulls and tix into the gems/tix strings the stores already hold via `splitPulls`:
tix first, capped at the total, gems pay the rest, so the written rows are unchanged. A tape button sets
tix to the whole count ("All tix"), then reads "All gems" and puts it back on gems.

`pulls()` (`services/gacha/pulls.ts`, shared by Event, Ordinary and Other): a blank currency is 0, gems
must be a multiple of `GEMS_PER_PULL` (300), and under 1 pull is `null`. Molds: `toRow` is `null` when
names exceed the amount, and a Perfect mold needs names equal to the amount (`moldRows.ts`).

### Detail: Extra pulls

Other: Free Pulls is one row with `rateUpName` required and `sourceDetail` blank. It is laid out
like Event: the rate-up picker uses Event's banner lock and `autofill` (`rateUpPool`, `showAll`,
`autoName` in `otherStore`; every SSR but Abnormal, since there is no banner type), a fixed
"1 pull, free." line stands where Event has `PullSpend`, and "SSR pulled" is a single picker
(`hitPool`: non-limited SSRs plus the rate-up) with the rate-up as its `pinned` chip. A hit is
required (exactly one name; misses are not logged). `prune` drops a limited name that is no longer
the rate-up, for every type. Guaranteed SSR
needs `sourceDetail`, and its `pulls` is typed, never derived from gems. It needs no hit: a Step Up can
give no SSR, saved as `totalSsr` 0 with a blank `ssrDetails`. For this type only, Info suggests
`Step Up <year>` and `New Year SSR Selection Box <year>` in a `datalist` (`infoSuggestions` in
`services/other/otherRows.ts`): the year of the entry date, or the next one in December, since the
New Year patch starts on the last game day of the year. Picking one fills Info only.

### Detail: Spending

Spending: a purchase belongs to its WIB calendar day, not the game day. Prices are validated as
whole rupiah and dollars with up to two decimals (`validIdr`, `validUsd`); separators are rejected so
`79.000` never lands as 79. The store checks the `Spending` headers when it reads history.

Spending: choosing a type prefills both prices from the last purchase of that type (`lastPrices`), and
the owner can overtype them; a type change replaces only blank prices or the old type's untouched
fill. After a save the form keeps type, prices and platform, except when nothing is left to enter
(Monthly Pass resets fully, so a stray second tap can't log it twice). `Campaign Pass` is no longer a type (`SPENDING_TYPES`); old rows still
read.

### Public surface

| Form                                            | Tab(s) written                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------- |
| Event, Ordinary, Molds, Social, Other, Exchange | `Event`, `Ordinary`, `Mold`, `Social`, `Extra`, `Exchange`, each plus `Overcore` |
| Spending (`spendingStore`)                      | `Spending`                                                                       |

- Overcore: `checkOvercores` in `services/overcore/overcore.ts`, used by the six pull stores. Lines:
  `config/overcoreLines.ts`.
- Pulls and tix: `components/PullSpend.vue` (Event, Ordinary, Other). Rate-up header, pool toggle and
  picker: `components/RateUpPicker.vue` (Event, Other).
- Side-effect previews (mileage, gems, vouchers, shards): `ui-gacha-balances/spec.md`.

### Other rules

- Pull stores expose `isDirty` (the tab dot) and `discard()` (see `ui-navigation/spec.md`).

### Gotchas

- Overcore pain levels are fixed by source (`painLevel`): Social/Extra 1, Ordinary 2, Event 3,
  molds 2 to 5, Exchange 6 or 7.
- `overcore.ts` has a `shortcut:` note: a backdated save uses "last copy + n", which may differ from
  where the sheet formula would place it. The Exchange preview shares it.

### Known gaps

- The Spending types `Mission Pass, Costume` and `Event Pass, Costume` must be split by hand on the
  sheet; whether that was done on the real sheet is unconfirmed (a test fixture still has one).
