# UI stats

## Purpose

The Facts page (`/stats/random`) shows one fact at a time as a card: a title, a question with its filters filled in,
and one answer. The viewer picks the fact or rolls one at random. Every answer is computed in the
browser from raw rows read with `getValues`. Nothing is written, so the writer contract is
untouched, and the CLI does not read facts. All in `ui/`. Vocabulary is in `GLOSSARY.md`; the why is
in `docs/decisions/0008-stats-computed-in-the-client.md`.

This doc does not list the facts. `FACTS` in `ui/src/services/stats/facts.ts` is the catalog, spread
mostly from one file per tab (`anomalyFacts.ts`, `specialFacts.ts`, `gearFacts.ts`,
`furnaceFacts.ts`, `levelFacts.ts`, `profileFacts.ts`, `soloRaidFacts.ts`, `campaignFacts.ts`,
`towerFacts.ts`, `unionRaidFacts.ts`, `socialFacts.ts`, `eventFacts.ts`, `ordinaryFacts.ts`, `moldFacts.ts`,
`exchangeFacts.ts`, `extraFacts.ts`, `pullFacts.ts`, `acquisitionFacts.ts`, `dupeFacts.ts`,
`overcoreFacts.ts`, `rosterFacts.ts`, `spendingFacts.ts`, `costumeFacts.ts`, with tests beside them). `clears.ts` holds what Campaign and Tower share: parsing a
clear row and the computes both use; `clearRows.fixture.ts` is their test data. `Profile`, `Campaign`,
`Tower`, `UnionRaid` and `UnionSeason` are written by the CLI; `PROFILE_TAB`, `CAMPAIGN_TAB`,
`TOWER_TAB`, `UNION_RAID_TAB` and `UNION_SEASON_TAB` mirror its headers and only stats read them. A fact that reads two tabs lives in one of their files (`interception-*` in
`specialFacts.ts`, `gear-special-*` in `gearFacts.ts`, the combined Campaign facts in
`towerFacts.ts`).

Per-tab rules (what a row means, what a fact leaves out) are in `ui-stats-facts.md`; the card UI (states, pick sheet, filter panels) is in `ui-stats-card.md`.

## Public surface

- `ui/src/services/stats/facts.ts`: the types (`Fact`, `Filter`, `Columns`, `Values`, `Answer`,
  `Category`), `CATEGORIES` (the picker's order), `FACTS`, and `fillQuestion`, which fills each
  `{filterId}` in a fact's question with the chosen value's question text (`…` while unchosen).
- `ui/src/services/stats/format.ts`: how answers write dates, months, counts, large numbers,
  durations, percents, signed changes and money. `rules.ts`: ties to the earliest row (`firstMax`),
  `topWithCount`, and the instant and game day of a date cell (`cellTime`, `cellGameDay`,
  `groupByGameDay`).
- `ui/src/services/stats/ranges.ts`: the Date range filter (`dateRange`, `customRange`), `RANGE_PRESETS`,
  `ANY_PERIOD`, `inRange`, `dateFields` and `chipText`.
- `ui/src/services/stats/loader.ts`: `createLoader()`, the header-and-column reads (batched per spreadsheet when the API has `batchGetValues`) and the cache. Two reads of one tab merge their columns.
  `roll.ts`: `rollValues`, the random pick of every filter. Both have tests beside them.
- The card, its stores, the page and its sheets are in `ui-stats-card.md`.

## How a fact is defined

A `Fact` is a plain object in `FACTS`:

- `id`, `category`, `title`. `category` is one of `CATEGORIES`. The picker chooses a category
  before a fact, shows only categories that have facts, and lists titles.
- `question`: a sentence template with a `{filterId}` slot per filter.
- `filters` (optional): each has `id`, `label` and `options`, either a string array or a function of
  the loaded columns (for options derived from the data). There is no default value. If "any"
  makes sense, the fact lists it as an ordinary option.
- `reads`: a list of `{ tab, columns }`. `tab` is a `TabSpec` (`spreadsheetId` and `tab`, from
  `ui/src/config/sheets.ts`) and `columns` are header names. A fact belongs to one spreadsheet and
  may read several of its tabs. By convention (ADR 0008) a fact never crosses the journal and gacha
  spreadsheets and a tab that has to is migrated instead; each `tab` carries its own
  `spreadsheetId`, so nothing in the code enforces this.
- `compute(cols, values, today)`: `cols[tabName][header]` is the column's cells below the header,
  `values` the chosen filter values, `today` the game day (`YYYY-MM-DD`). It returns an `Answer`:
  a string built with `format.ts`, or `null` for no answer. `"0"` is a real answer.

Cells arrive raw (`UNFORMATTED_VALUE`): blanks are `''`, dates are serial numbers or ISO text,
and the number of rows is the whole tab. Compute filters blanks itself.

## How to add a fact

1. Add an object to the tab's file (a new `<tab>Facts.ts` is spread into `FACTS` in `facts.ts` and
   imports only types from it, so there is no cycle). Reuse the `TabSpec` constants from `config/sheets.ts`
   in `reads`; use the exact header text from the sheet (ask when unsure).
2. Declare only the columns `compute` uses. Each one costs a read the first time its tab is used.
3. Format the answer with `format.ts`; use `rules.ts` for ties, superlatives and per-day grouping.
4. For a date filter, add `dateRange(cols => <date cells>)` to `filters`, with `{ quick: false }`
   on finished history, and use `inRange(values.range, today)` as the predicate over the date column.
   Do not compute dates by hand.
5. For options derived from data, give `options` as a function of `cols`. These are available once
   the tab has loaded, which the store guarantees before it asks.
6. Add a case to `statsStore.test.ts` only if the fact needs behaviour the store tests do not
   already cover. Test its `compute` in the tab's test file. The picker, the roll and the page read
   `FACTS`, so nothing else changes.

A new tab or header is a sheet change the owner makes by hand. Say so when a fact needs one.

## Loading and cache

- Nothing loads at app start. A tab loads when a fact that reads it is shown.
- `load` reads the header row (`'Tab'!1:1`) once per tab, finds each declared column by header
  name, then reads that column (`'Tab'!C:C`). It uses `UNFORMATTED_VALUE`.
- The cache is a `Map` inside the store, keyed on `spreadsheetId!range`, holding the read's
  promise. It lives in memory for the session, so concurrent asks share one read. A failed read is
  evicted so Retry refetches. Sheet data is never stored in `localStorage` or IndexedDB; only pins are (`ui-stats-card.md`, Pins).
- `setFilter` re-runs `show` against the cache, so changing a filter makes no new read.

## Filter text and the Date range

An option's value is its chip text. A filter's `say(value)` gives the question text where it differs
(`any boss` on the chip, nothing in the question); an empty text drops the slot and its space.

The Date range (`kind: 'dateRange'`, id `range`) offers `any period`, the range presets (Quick,
hidden with `quick: false`) and `in <year>` for each year in the fact's date cells. It also takes a
custom value outside its options, `from..to` built by `customRange`; `to` is left empty when it is
today, and the question then reads `since <date>`, otherwise `from <date> to <date>`. Rolls and the
Random button draw from the options, so never a custom range.

Presets resolve against the game day (`gameDay(now)`, passed to `compute` as `today`), never the
device clock directly. Weeks start on Monday and months are calendar months. `inRange` is a predicate
over a raw date cell: a cell is placed by `cellGameDay`: blank cells are never in range, `any period`
included; serial numbers, ISO text and WIB timestamps work; anything else is out of range. An unknown
range throws, which becomes an `error` card.

`show`, `setFilter`, `roll` and the pick functions take an optional `now` (and `random`, `api`,
`facts`) so tests inject them.

## Invariants and rules

The rules (fact as code, no writes, header-name columns, lazy loading, no filter default, `gameDay`
ranges) are stated where they apply above and in ADR 0008.
