# UI report (Stats page)

`/stats` is the report: one report period (All time, or a year from 2022 to the current game year; default the current year, not kept between visits), nine groups read top to bottom. Vocabulary in `GLOSSARY.md`, the why in ADR 0013. `/facts` is the old page (`ui-stats.md`). Nothing is written to the sheet.

- Definitions: `ui/src/services/report/`, one file per group (`pulls`, `spending`, `roster`, `anomaly`, `special`, `gear`, `progress`, `raids`, `modes`) plus `hero.ts` (pulls, SSRs, SSR rate, active pull days) and `index.ts` (`GROUPS`, `HERO`). A group is blocks of lines (`types.ts`). A line names a fact (`fact`, `values`) or carries its own `run` (reads plus compute) where no fact reduces to a period value (pull counts by tab, copies by source, the hero figures).
- `engine.ts`: `computeGroup` loads each line's `reads` through the facts loader and asks the fact's own `compute` with the period as `range` (or `season` for union raid facts). A year adds the all-time value as a muted sub-line; a fact with no period filter is marked undated. `each` makes one row per option of a filter (`top` keeps the biggest N, the rest sum to Others). A bar block shows each row's share of the rows' sum; `total: 'sum'` or a line gives the total row. All-zero groups read "Nothing logged".
- `ui/src/stores/reportStore.ts`: `useReportStore`. `show(id)` loads a group once (an errored one reloads); `setPeriod` recomputes only loaded groups; a period change mid-read reruns, so no stale period shows. It reuses `useStatsStore().load`, so the cache is shared with Facts.
- `ui/src/pages/Stats.vue`: an `IntersectionObserver` (`rootMargin` 100%, about one screen ahead) calls `show` per group. Nothing loads at app start.
- Fact answers are strings, so a line's value is the fact's own wording; shares and the sum read the first number in it (`num`).
- A line a fact can't reduce cleanly to a period value is cut or adjusted in the group file, not in the fact.
