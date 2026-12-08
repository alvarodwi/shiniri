# Gacha Heatmap (Pulls and Molds)

Branch: `feat/pulls-heatmap` (from `develop`; unreleased, so it carries this too)
Status: implemented.

Extends the Pull Heatmap with a Molds view and renames the page. Read-only: no sheet change, no
write, no CLI change, no manual sheet step.

## Rename

- Route `/stats/pulls-heatmap` becomes `/stats/gacha-heatmap`. No redirect: the page was never released.
- Title and nav label "Gacha Heatmap". `PullsHeatmap.vue` becomes `GachaHeatmap.vue`,
  `pullsHeatmapStore` becomes `gachaHeatmapStore`, `services/pullsHeatmap/` becomes
  `services/gachaHeatmap/`.
- `docs/state/ui-pulls-heatmap.md` becomes `ui-gacha-heatmap.md`; update the links in `CLAUDE.md`,
  `ui/CLAUDE.md`, `ui-navigation.md` and `ui-report.md`. `docs/plans/2026-12-08-pulls-heatmap.md` is
  archived with the rest by `/sync-state`.

## Toggle

- A Pulls/Molds `TapGroup` next to the period picker. Default Pulls, kept in the store, not saved
  between visits.
- The period picker is shared (`reportStore.period`). `READS` gains the `Mold` tab
  (`date`, `moldType`, `pulls`, `totalSsr`), so one cached read serves both views and switching the
  toggle recomputes without reading the sheet again.

## Molds view

- Plain molds only: Perfect molds always give an SSR and would say nothing about luck. Rows with an
  unknown `moldType` are skipped. Blank or non-numeric `pulls`/`totalSsr` count as 0.
- A day is the sum of its plain mold rows placed on that game day (`cellGameDay`), Monday-first
  weeks, period filtering by `inRange`, same as the pulls view.
- Each day carries `opens` (`pulls`), `ssr` (`totalSsr`) and `expected` = sum of `pulls * odds / 100`
  per mold type. Odds are the existing `ODDS` table (Purple 21, HQ and Yellow 61, manufacturers 50);
  move it from `services/stats/moldFacts.ts` to a shared place and import it in both, so there is one
  copy.
- Colour is the sign of `ssr - expected` (better or worse than the odds), strength is
  `min(opens / FULL_STRENGTH_OPENS, 1)`.
- Cell label: `Mon 3 Dec 2026 · 12 molds · 8 SSR · 6.1 expected · +1.9`.
- Weekday rows: opens, SSR, expected, the difference as a count and as points
  (`(ssr - expected) / opens`). `best` goes by the points difference and needs
  `MIN_WEEKDAY_OPENS`; below that the row says "too few to tell". A tie lists every tied weekday.
- Constants: `MIN_WEEKDAY_OPENS = 30`, `FULL_STRENGTH_OPENS = 10` (the owner opens at most ~5 a week and
  hoards to sessions of 10). Pulls constants stay at 100 and 100. All easy to retune.
- Shortcut: strength is the open count only, not a significance test.

## Code shape

- Generalise `buildHeatmap` and `cellTone` so both views feed the same calendar and weekday
  components: a day is `{ day, n, ssr, expected }`, where the pulls view's `expected` is the
  period's overall rate times `n` (so "vs overall" stays the pulls behaviour). Keep the pulls output
  unchanged.
- Keep the loading states, the mid-read period rerun, and the error and empty states as they are.

## Tests

- Mold build: Perfect and unknown types excluded; expected from mixed types; blank cells as 0;
  day placement across the game-day cut-off.
- Best weekday: threshold, tie, below-threshold label.
- Store: toggle recomputes from the cache with no extra read; period change reruns.
- Route and nav: `/stats/gacha-heatmap` resolves, the old path does not.
- The pulls tests keep passing unchanged apart from the rename.

## Docs

`/sync-state` at the end: the renamed state doc covers both views; `ui-navigation.md` gets the new
route.
