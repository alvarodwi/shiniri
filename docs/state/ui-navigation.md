# UI navigation, Pulls and Log

## Purpose

How the web app's pages are grouped and reached, how the six pull forms share one page, and how
the Log pages audit rows. All in `ui/`. No sheet write behaviour lives here.

## Public surface

- Header and groups: `ui/src/App.vue`, driven by `NAV` and `groupOf` in `ui/src/router/nav.ts`.
  Groups are Journal (Anomaly, Gear, Equip, Outpost, Raid, Modes), Gacha (Pulls, Costumes, Banners, Spending), Info (News, Log, Database, Data)
  and Stats (Recap, Facts, Report, Heatmap). The open sub-page is `linkOf`: an exact path, else the link the path sits under, so `/stats/<group>` underlines Report.
- Routes: `ui/src/router/index.ts`. Real routes are `/journal/*` (`/journal/raid`; `/journal/solo-raid` redirects to `/journal/raid?view=solo`; `/journal/level` and `/level` redirect to `/journal/outpost?tab=level`, the Level form being an Outpost tab), `/gacha/*`, `/stats/recap` (Journal and Gacha tabs: `ui-recap.md`, `ui-gacha-recap.md`), `/info/news`, `/info/log`, `/info/database` (`ui-database.md`), `/info/data` (`ui-read-cache.md`), `/stats/random`, `/stats/heatmap` (`ui-gacha-heatmap.md`; static paths outrank `/stats/:group` whatever the list order, tested in `nav.test.ts`), `/stats`, `/stats/:group`. `/journal/recap` and `/gacha/recap` redirect to `/stats/recap`, `/stats/gacha-heatmap` to `/stats/heatmap`, `/facts` and the retired `/stats/pinned` to `/stats/random`. Hash history.
- Old paths: `ui/src/router/redirects.ts`; any unknown path (`NOT_FOUND`) redirects to the default page. Each old form path goes to `/gacha/pulls?form=<key>`.
  `/special` goes to `/journal/anomaly` (`redirects.test.ts`): the Special page was dropped for good.
- Pulls page: `ui/src/pages/PullsPage.vue`, the Gacha running head and `ChapterTabs` over `PULL_FORMS`
  (`ui/src/services/gacha/pullForms.ts`) that renders one form page inside `<KeepAlive>`.
- Raid page: `ui/src/pages/RaidPage.vue`, the Journal running head and Solo | Rush | Union `ChapterTabs` (`services/unionRaid/raidView.ts`, remembered in
  `shiniri.raidView`, first visit Union). Leaving Solo asks first when `useSoloRaidStore().isDirty`, and confirming
  calls `discard()`. The page's h2 is visually hidden, and each tab page's root is a `div` inside Raid's one `<main>`. Rush is `RaidRushPage.vue` (`ui-raid-rush.md`); a Rush season line switches to Solo with that season picked. Union is `UnionRaidPage.vue`, a read-only viewer: `useUnionRaidStore` reads `UnionRaid`,
  `UnionSeason` and `NikkeDatabase` once per session; `services/unionRaid/unionView.ts` (`unionView.test.ts`) builds
  the Members and Bosses tables for one finished season and mode (default newest season, Hard). Squads show as
  NIKKE icons (`SquadIcons`, photo prints) matched by name, text when unmatched. The owner's row is matched by the
  `ME` nickname from `unionRaidFacts.ts`. Hits made only: no live season, no missed hits.
  Paperback: the season stepper (`SeasonStepper`, shared with Solo) and its dates and summary (level, bosses down, HP left) on the paper;
  a pink "your raid" note first (rank among hitters, damage, share with one decimal under 10%, and the union's total for the mode:
  the sum of every member's hits, never the season's `damageDealt`, which counts only hard level 4; it stays when the owner did not hit);
  then Mode and Group by (`TapGroup` `box`, one labelled row each) on a yellow note, both remembered in
  `shiniri.unionMode` and `shiniri.unionView`. The ledger stays on the paper with no ruled lines:
  hits as tally marks, each boss's `RaidBoss` art (rules in `ui-journal.md`), the
  weakness as its element icon. An opened row lists each hit with a pastel Day label, the damage, the squad and a
  💀 sticker on a final hit. Page styles are scoped in `UnionRaidPage.vue`; DESIGN.md has the patterns.
- Facts page: `/stats/random`, `ui/src/pages/FactsPage.vue`. Its facts, loading, cache and range presets are in
  `ui-stats.md`; the card, its stores and sheets in `ui-stats-card.md`.
- Stats report: `/stats` (overview) and `/stats/:group` (one section each). See `ui-report.md`.
- News page: `ui/src/pages/NewsPage.vue` over `ui/public/news/` (see `cli-tools.md`, publish_news). It fetches
  `index.json` once, filters by kind, year and month with `services/news/news.ts` (`news.test.ts`), and
  fetches a note's `.md` only when `?note=<id>` is set. The text is rendered with `marked` and sanitised with
  `DOMPurify`, both imported on demand. Months with no note are disabled; picking a kind or year that drops the
  chosen year or month clears it. Notes are read-only and nothing is stored.
  Before rendering, `tidyNote` (`news.ts`) cleans the game's markdown: drops the leading `#` title (the page
  shows `title` from the index), turns `&nbsp;` into spaces (some notes used them between every word, so lines
  could not wrap), sets `\* ` fine print and the circled-numeral rules (①–) as one blockquote (small, pencil,
  no side bar; the rules hang inside it), bolds the number of a long `14.3 Text` item, and makes section lines
  `h4`/`h5` (patch notes: short `1. Name` / `1.1 Name` lines without a trailing `.` or `:`; dev notes:
  whole-line bold). An open note shows an "In this note" jump list of its `h4`s (only with 3+, a pencil-underlined
  toggle that closes when a section is picked), Newer/Older as contents lines (title, leaders, date) over the
  whole sorted list (not the filter), an "All news" tape, and `BackToTop`. Opening a note scrolls to the top;
  closing it restores the list's scroll position. A failed load shows "Couldn't read the note. Try again." with
  the reason in pencil and a tape; a stale chunk (the page outlived a deploy) offers "Reload" instead.
- Log page (`/info/log`): `ui/src/pages/LogPage.vue` over `useLogStore` (`ui/src/stores/logStore.ts`): `ChapterTabs`
  per spreadsheet, newest first, infinite scroll. Saves group under a running head per day, each a
  contents line (form, leaders, time) with rows and ranges pencilled under it. The open sheet and each
  sheet's form filter live in `useLogStore` (`active`, `picked`), so they survive leaving the page for the
  session. The Form select shares one row with its label, and a "Show all" line button beside it appears while a filter is on. A `cli-` form shows without its prefix, with "CLI ·" opening the pencil line. While a filter has no match yet and more is
  left, the page says "Looking for <form>…"; the list ends with "End of the log.". A load error is a short
  line, the reason in pencil and a Retry tape (the News shape). `reset()` (Refresh) only marks sections
  stale, so rows stay on show until the new read lands.

## Invariants and rules

- The active group comes from the URL, never from a hand-kept list. Tested in `nav.test.ts`.
- A new page edits two lists: its link in `NAV` (`router/nav.ts`) and its route in `router/index.ts`. `nav.test.ts` checks invariants, not labels: every link resolves to a page (not a redirect), each group's `to` is one of its links, and every link sits in its own group. One generated route table was considered and dropped: it saves two mechanical lines per page and would need entries with no link (`/stats/:group`).
- Old bookmarks keep working. Tested in `redirects.test.ts`. Pulls, Raid and Outpost also follow one (`?form=`, `?view=`, `?tab=`) while they are
  open, and drop the query.
- Switching form never asks and never discards: `<KeepAlive>` keeps every form's draft, and a tab whose
  store is `isDirty` shows a dot (`dirty` on the `ChapterTabs` option). Leaving Pulls through the header
  is not guarded. The six form pages have a visually hidden `<h2>`; the open tab is the title.
- Every pull store exposes `isDirty` and `discard()`. `isDirty` is `isEntryDirty`
  (`ui/src/utils/dirty.ts`), which ignores `date`. Tested per store and in `dirty.test.ts`.
- The remembered form lives in `localStorage` key `shiniri.pullForm`, default `event`. Storage is
  resolved inside the `try`, so blocked site data falls back instead of throwing
  (`pullForms.test.ts`).
- Log reads one audit tab per `open(name)`, chunks of 20 from the bottom. `oldest` is the cursor;
  row 1 is the header and is never read. `busy` blocks overlapping reads. A failed `more` keeps the
  loaded entries. Tested in `logStore.test.ts`.
- Log filters by form: one `<select>` per sheet (`picked`, '' is all), with app forms and `cli-*`
  actions in separate optgroups. `FORMS` in
  `ui/src/services/log/entries.ts` lists each sheet's forms in order; `formsOf` adds any other form seen
  in the loaded entries. The filter works on loaded entries only, so a form further down shows after
  more scrolling (`entries.test.ts`).
- `BackToTop` (`ui/src/components/BackToTop.vue`) appears after 600px of scroll, as a `btn-tape` with its
  position forced (`!fixed`/`!absolute`, since `.btn-tape` is `relative`). News, Costumes, Database,
  `NikkeSheet` and `SheetShell` use it.
- Tab labels are the `name` of each `SPREADSHEETS` entry (`Journal`, `Gacha`). The mock fixtures
  key their audit rows by the same name (`ui/src/services/mock/fixtures.ts`).
- The mock sheets API reads whole-row ranges like `'Tab'!1:1` as well as `A1:G1`, `A:A` and `B12`
  (`mockSheetsApi.test.ts`).

## Owns

- Browser `localStorage` key `shiniri.pullForm`. The read cache is separate (`ui-read-cache.md`).

## Gotchas

- The six form pages have a `<div>` root. `PullsPage.vue` owns the page's `<main>`.
- `KeepAlive` keeps a form mounted for a visit to Pulls, so a switch doesn't read the sheet. `usePullForm` (`stores/pullForm.ts`)
  loads on each visit, and again when a form is shown after another one saved, since a save moves the balances that all of them
  preview. The message of a failed save outlives that read.
- `LogPage.vue` loads the next chunk through `useNearBottom` (`utils/nearBottom.ts`, shared with Database and Costumes), re-checking after each chunk, and does not load while a section
  has an error. Retry is the way out.
- Adding a pull form needs a `PULL_FORMS` entry, the `pages` and `stores` maps in `PullsPage.vue`, and
  `isDirty` and `discard` on its store.
- From 768px the app column (`.book` in `App.vue`) sits 40px below the top of the window, on the
  `--desk` colour. Its `::before` and `::after` draw the corner tape and `.book-ribbon` the ribbon
  (`ui/src/styles/app.css`), so the column has no pseudo-elements free.

## Known gaps

- The look of the tab dot, the sub-row at phone width and the scroll observer were not checked in a browser.
- Union viewer: no live season (the sheet only gets locked seasons), no missed hits or never-hitters, owner matched by
  nickname (`ME`), not `memberId`. Own parser in `unionView.ts`, apart from `unionRaidFacts.ts`.
