# UI forms: Gacha

## Purpose

The Gacha-group forms: the six pull forms on the Pulls page, Overcore, Spending, Costumes and
Banners. Shared store shape, save rules and pieces are in `ui-pages.md`; the Pulls page itself is in
`ui-navigation.md`. All paths are under `ui/src/`.

Paperback layout (DESIGN.md), on all six pull forms: centred chapter title, then three
`StickyNote`s in page colour order: yellow says when (and what kind), pink says how much, mint holds
the Nikke picker and notes. Social: the date; pulls and the social-points hint; the SSR picker, its
count and notes. Event: the date and banner type (a select of the sheet's verbatim values, Regular first and by
default); the rate-up with its Live banner / All Nikke `underline` toggle, the pull spend and its
side-effect previews; the SSR picker, its count and notes. Ordinary: the date; the pull spend and
its side-effect previews; the SSR picker, its count and notes. Mold: the date, the mold (a select of Elysion,
Missilis, Tetra, Pilgrim, HQ, Purple; Elysion Mold by default) and Normal or Perfect (pencil `box`;
Perfect is disabled on Purple, and moving to Purple falls back to Normal); opens and the shard previews; the SSR picker, its
count, its warnings and notes. Exchange: the date and source (a select, Gold Mileage by default, with the picked currency's icon
inside the field); copies and
the mileage preview; the target, the stage outcome, the Overcore warning and notes. Extra: the date
and type (a select, Welfare Unit by default); Info plus
gems and pulls (Guaranteed SSR) or copies (Welfare), or for Free Pulls the rate-up with its Live
banner / All Nikke `underline` toggle; the SSR picker and count (Guaranteed), the one hit (Free
Pulls) or the Nikke (Welfare), and notes. The last save is a pencilled apricot note and the Overcore
remark a pencilled blue one.

## Public surface

| Form | Tab(s) written |
| --- | --- |
| Event, Ordinary, Molds, Social, Other, Exchange | `Event`, `Ordinary`, `Mold`, `Social`, `Extra`, `Exchange`, each plus `Overcore` |
| Spending (`spendingStore`) | `Spending` |
| Costumes (`costumeStore`) | none, read-only |
| Banners (`bannersStore`) | none, read-only |

- Overcore: `checkOvercores` in `services/overcore/overcore.ts`, used by the six pull stores. Lines:
  `config/overcoreLines.ts`.
- Pulls and tix: `components/PullSpend.vue` (Event, Ordinary, Other).
- Side-effect previews: `components/SideEffectPreview.vue`, one "After this save" tally per form
  taking a `rows` list (falsy rows skipped), fed by `readMileages` in `services/mileage/mileage.ts`
  and `hqShardsOf` in `services/molds/moldRows.ts`. A row the save changes gets a dotted pencil track
  (`.step-track`, from `balanceTrack`): a spend is hatched against what the balance had, a gain is
  inked inside the step toward the next pull or spark; an unchanged row has none; the "since Profile" remark prints once per distinct
  snapshot date, naming the rows only when dates differ.

## Invariants and rules

- Pull forms and Spending have no duplicate guard: several entries per day are normal.
- Pull stores expose `isDirty` and `discard()` (see `ui-navigation.md`).
- Overcore: from copy 12 (past C7) each copy gets an `Overcore` row. The start copy comes from the sheet's
  `AllPulls` (`copy`) and `RosterLog` tabs, both read-only here. An error cell in `AllPulls`
  (`copy`) throws and aborts the save, so no row is skipped silently. `overcore.test.ts`.
- Overcore: `findOvercores` returns nothing when RosterLog has no baseline, or the date is on or before
  it. One remark is built from the worst level and names all the overcores in a save. An overspec adds
  `OVERSPEC_LINE` and does not raise the level. Header errors from the reads name the tab.
- Pools by source (`ssrPool`, from the `overspec` and `limited` columns): Ordinary, Other (Extra) and
  Exchange Silver Mileage allow overspec, not limited; Social allows neither; Exchange Gold Mileage
  and Spending allow both. The Pilgrim molds give every non-limited overspec SSR, the other molds none.
  A Union Chip gives only `LIBERATION_UNITS` (`Sin`, `Quency`, `Guilty`, `Nihilister`), by exact name
  (`types/exchange.ts`). Changing the mold type or source prunes picks outside the new pool
  (`setMoldType`, `setSource`).
- The Mold page picks a family (`MOLD_FAMILIES`) and Normal or Perfect, and `moldType` turns the pair into
  the sheet string; Purple has no Perfect. Yellow Mold is retired: not pickable, but it stays in
  `MOLD_TYPES` and the stats tables so old rows still read.
- Event has two pools. The rate-up one (`pool`) is every SSR, Abnormal (by `manufacturer`) only on a
  collaboration banner. It is also narrowed to the NIKKEs whose banner is live on the entry date
  (`liveOn` in `services/banner/banners.ts`, matched by `resourceId`, from `banners.json`), with a
  Live banner / All Nikke `TapGroup` (`showAll`, shown only while a live banner narrows the pool; a live
  Abnormal unit outside a collab banner narrows nothing). The picked rate-up always stays in the
  pool. A date with no banner, or no `banners.json`, leaves the pool whole. With exactly one live
  banner `autofill` picks the rate-up, unless one was picked by hand; `autoName` is that filled-in value
  and does not make the form dirty. A banner type is still picked by hand. The SSR list (`listPool`,
  `canDrop` in `services/event/eventPool.ts`) is the non-limited SSRs, the chosen rate-up, and on
  `Winter Limited`, `Summer Limited` and `Summer Pilgrim Limited` banners the limited units of that
  season from earlier years, told by the `releaseDate` month (December, June to August) and
  `overspec`. Changing the rate-up, type or date prunes picks, by the unit's own flags, so an unloaded
  database wipes nothing.
- `PullSpend` turns pulls and tix into the gems/tix strings the stores already hold via `splitPulls`:
  tix first, capped at the total, gems pay the rest, so the written rows are unchanged. A tape button sets
  tix to the whole count ("All tix"), then reads "All gems" and puts it back on gems.
- `pulls()` (`services/gacha/pulls.ts`, shared by Event, Ordinary and Other): a blank currency is 0, gems
  must be a multiple of `GEMS_PER_PULL` (300), and under 1 pull is `null`. Molds: `toRow` is `null` when
  names exceed the amount, and a Perfect mold needs names equal to the amount (`moldRows.ts`).
- Exchange writes one row per copy (1 to `MAX_COPIES`) and only the last row carries the note, as does
  Other. Before save it previews the target's stage now and after (`outcome` in `exchangeStore`,
  `stageOf` in `overcore.ts`), from `readCopyStarts` read on load, and warns when copies go past C7.
  A failed read only hides the preview; Save re-reads both tabs. Its source icons are coloured, so
  their `TapGroup` options set `color`.
- Side-effect previews show live, before Save, and never block it. Event shows gold mileage, Ordinary
  silver (1 per pull), Exchange the picked mileage at −`SPARK` (200) per copy (none for Union Chip),
  Molds the HQ Perfect shards when HQ Mold (+12 per bust, `amount − names`) or HQ Perfect Mold
  (−50 per open) is picked, and the tower shards when a manufacturer mold, normal or Perfect, is picked
  (−50 per open). Each shows
  before → after, a bar toward the next 200 (or 50), and a count of what's ready; a negative after is
  a warning instead of a bar.
- Mileage (`mileageBalance`): the latest dated `Profile` row (CLI-written, once a day), plus `pulls` of
  Event (gold) or Ordinary (silver) rows dated after its game day, minus 200 per `Exchange` row of
  that source dated after it. Same-day rows are skipped (no time to order them), so the balance can
  trail by that day's logs; the preview says "Since Profile <date>". Extra and Social earn nothing.
  No dated Profile row, or a failed read, hides the preview. All four tabs are read on every
  load of Event, Ordinary and Exchange (`readMileages`), with no cache.
- Gems and vouchers (`stockBalance`, same read as mileage): the latest dated `Profile` row (`paidGems` +
  `freeGems`; `advRecruitVouchers` on Event; `recruitVouchers` on Ordinary), minus `gems`/`tickets` of
  `Event` and `Ordinary` rows dated after its game day (gems from both tabs; Event vouchers from Event only,
  Ordinary vouchers from Ordinary only). Income and `Spending` purchases aren't logged, so the balance only
  falls between snapshots. The preview subtracts the typed entry and warns, never blocks, below 0. On Event and Ordinary the
  gems and voucher previews sit above the mileage one.
- HQ shards (`hqShardsOf`): `HQ_SHARDS_AT` (a count read in game, with its date) plus 12 per HQ Mold
  bust minus 50 per HQ Perfect open, over `Mold` rows dated on or after that date, read on every Molds
  load. The log alone can't reproduce the game count: from the first HQ row it ends 22 shards off
  modulo 50, so whole-mold gifts don't explain it either. When the preview drifts from the game,
  read the game and edit `HQ_SHARDS_AT` (a release). Yellow Mold busts give none.
- Tower shards (`towerShardsOf`, `towerGain`): the eight Pilgrim/Elysion/Missilis/Tetra normal and
  Perfect balances. `TOWER_SHARDS_AT` (a game reading with its date) plus the floors climbed between
  the `Profile` tower row on or before that date and the newest one (per floor 1 shard, 5 on every 5th;
  Perfect 5 on every 20th, Pilgrim every 30th), minus 50 per mold opened in `Mold` rows dated after
  that date. The reading is end of day, and a Profile row counts that day's floors whole. The newest
  row is used as is. No Profile row to start from, or a failed read, hides the preview (`tower` in
  `moldsStore`). Drift is fixed by editing `TOWER_SHARDS_AT` (a release).
- Other: Free Pulls is one row with `rateUpName` required and `sourceDetail` blank. It is laid out
  like Event: the rate-up picker uses Event's banner lock and `autofill` (`rateUpPool`, `showAll`,
  `autoName` in `otherStore`; every SSR but Abnormal, since there is no banner type), a fixed
  "1 pull, free." line stands where Event has `PullSpend`, and "SSR pulled" is a single picker
  (`hitPool`: non-limited SSRs plus the rate-up) with the rate-up as its `pinned` chip. A hit is
  required (exactly one name; misses are not logged). `prune` drops a limited name that is no longer
  the rate-up, for every type. Guaranteed SSR
  needs `sourceDetail`, and its `pulls` is typed, never derived from gems.
- Spending: a purchase belongs to its WIB calendar day, not the game day. Prices are validated as
  whole rupiah and dollars with up to two decimals (`validIdr`, `validUsd`); separators are rejected so
  `79.000` never lands as 79. The store checks the `Spending` headers when it reads history.
- Spending: choosing a type prefills both prices from the last purchase of that type (`lastPrices`), and
  the owner can overtype them. `Campaign Pass` is no longer a type (`SPENDING_TYPES`); old rows still
  read.
- Banners (`pages/Banners.vue`, `/gacha/banners`): the `comingUp` list of `nikke` entries
  (`services/banner/banners.ts`: banners whose `end` is not before today's game day, running first,
  then by start), set as a Paperback playbill: a Refresh tape by the title, then "Now showing" (live)
  and "Coming soon" (announced). Each banner is a contents line: a `.photo-sticker` print
  (`nikkeIcon(resourceId)`, tilted by its id; missing art is a dashed slot with the initial) with a
  roman act numeral on a pastel `.count-sticker` on its corner, numbered on across both sections, the
  name in bold, dotted leaders to the day it ends (live) or starts (announced), and `bannerTag` under
  it ("ends in N days", "ends tomorrow", "last day today", "starts tomorrow", "starts in N days",
  announced ones adding "until" their end; a day or less left gets the wavy ink underline). When every live banner shares one window, a pencilled
  remark names it once ("Dec 3 → Dec 23, all three"). Nothing announced leaves the next act blank,
  "to be announced", with the remark "the calendar updates on patch day"; nothing live says "nothing
  running right now". `bannersStore` loads `banners.json` only (no sheet read, no costumes: the site's
  file has none); it never touches the Event lock, and a missing `banners.json` is both empty states.
- Costumes: reads `A1:I`; `priceUsd` is found by header name (Free = 0 shows a Free sticker, blank or
  text shows none); `releaseDate` is column H, a date serial or typed text. `costumeImage` accepts only
  `character/mi/<name>.webp`. Paperback album: search, the owned count with the total spent, and a
  Refresh tape on a yellow note; then owned costumes sorted by `newestReleaseFirst` (newest release
  first, undated last, equal dates keep newest-id first) and grouped by `byReleaseMonth` under a
  running head per month ("NOVEMBER 2026 · 3", "Undated"). The sort runs before the 24-at-a-time
  slice, so a later batch never holds a newer costume. Each costume is a 2:3 `.photo-sticker` print in
  two columns (the even one dropped), tilted by `stickerStyle(costumeId)` so a print keeps its tilt
  under search. Tapping a print opens a native `<dialog>` with the whole 1:2 art and its date, grade,
  source and price on a yellow note; tap, Esc or the Close tape put it back.

## Gotchas

- Overcore pain levels are fixed by source (`painLevel`): Social/Extra 1, Ordinary 2, Event 3,
  molds 2 to 5, Exchange 6 or 7.
- `overcore.ts` has a `shortcut:` note: a backdated save uses "last copy + n", which may differ from
  where the sheet formula would place it. The Exchange preview shares it.
- The side-effect previews always add the entry being typed, even a backdated one the Profile
  snapshot already counts.

## Known gaps

- Mileage previews skip rows dated on the Profile snapshot's own game day, so the balance can trail by
  that day's logs until the next snapshot.
- `HQ_SHARDS_AT` and `TOWER_SHARDS_AT` are game readings kept in code; it needs a manual recalibration and a release
  whenever the preview drifts.
- The Spending types `Mission Pass, Costume` and `Event Pass, Costume` must be split by hand on the
  sheet; whether that was done on the real sheet is unconfirmed (a test fixture still has one).
