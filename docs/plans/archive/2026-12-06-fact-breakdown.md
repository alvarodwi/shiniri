# Fact breakdown

Status: ready-for-agent
Branch: `feat/fact-breakdown` (from `develop`; merges only when every fact is done)
Decision: `docs/decisions/0017-fact-answers-carry-a-breakdown.md`

## Problem

A fact answer is one line. The viewer can't see which rows produced it, and a tie silently names the
earliest item as if it won outright.

## What changes

### Engine (`ui/src/services/stats/`)

- `Answer` becomes `{ answer: string | null; breakdown: { tied: string[]; rows: string[] } }` for all
  381 facts (big bang). `answer` stays exactly the string it is today, so existing answer
  assertions keep holding.
- Lines are plain text built with `format.ts`, e.g. `3 Oct 2023 · Tetra · 14 drops`.
- **Rows** are the inputs the answer was computed from, one unit per line (a sheet row, or the group
  the fact works in: a day, a chase, a banner):
  - count: what was counted; total: what was summed;
  - average / percent: the items averaged or counted;
  - "days since" / "first time": the one row it came from;
  - difference: the two ends.
- Row order: newest first; superlatives ("most", "longest", "highest"...) best first by their score.
- Facts return every line; nothing caps in a fact.
- **Ties**: add `allMax` to `rules.ts` (every item with the top score, in the order given).
  `firstMax`, `topWithCount`, `most`, `longestGap` and `streak` are rebuilt on it. The named winner is
  still the earliest; the other tied items go to `tied`, the winner first and marked. Hand-rolled
  ties found in the tab files move onto `allMax`. `tied` is empty when there is no tie.

### Facts card (`pages/Facts.vue`)

- Under the answer, "tied with N more" when `tied` has entries (rendered from `tied.length`, not
  part of `answer`).
- A fold "Show the rows ✏️" / "Hide the rows", collapsed by default, hidden when `tied` and `rows`
  are both empty (so a `null` answer or a `0` from nothing counted has no fold).
- Inside: **Tied (N)** (only on a tie, winner marked), then **Rows (N)**, headed in the card's
  running-head style. Each section shows 10 lines, then "Show all N", which expands in place; the
  fold scrolls past about half the screen, like the sheets.
- Arriving from a pin link opens the fold.

### Pinned (`components/stats/PinStrip.vue`)

- A pin shows `answer` plus "tied with N more"; no fold.
- A "🔍 Details" `.btn-tape` beside Unpin links to
  `/stats/random?fact=<id>&<filterId>=<value>...` (a custom range's `from..to` as is).

### Opening from a link (`pages/Facts.vue`)

- On mount, a `fact` query shows that fact with those values instead of rolling, then
  `router.replace` drops the query (Back still returns to Pinned).
- Unknown fact id: roll as today. A value not among the filter's current options is left unchosen,
  so the card opens `pending` on that filter. Custom ranges are always accepted.

### Not changing

- The Stats report (`services/report/`) reads `.answer` only: no breakdown, no tie suffix.
  `engine.ts:52` and `pulls.ts:43` change only to read `.answer`.
- No sheet change; nothing is written.

## Testing

- `rules.test.ts`: `allMax`, and each rebuilt helper's `tied`.
- Every `<tab>Facts.test.ts`: existing assertions move to `.answer`; add `breakdown` assertions per
  fact (rows, order, tied where a tie is possible).
- `statsStore` / page: the query open path (known fact, unknown fact, stale value, custom range) and
  the query being cleared.
- PinStrip: the Details link carries id and values.

## Done when

- All 381 facts return a breakdown, `npm test` and Prettier pass, the report renders as before.
- `/sync-state` updates `ui-stats.md`, `ui-stats-card.md` and `ui-report.md` (report reads `.answer`)
  and archives this spec.

## Work order

Commit per step so rebases on `develop` stay small:

1. `Answer` shape, `allMax` and the rebuilt helpers, report and PinStrip reading `.answer`
   (facts temporarily return `{ answer, breakdown: { tied: [], rows: [] } }` through a wrapper).
2. One commit per tab file: real breakdowns and tests. The wrapper is gone once the last tab lands.
3. The card fold and the tie suffix.
4. The pin Details link and the query open path.
