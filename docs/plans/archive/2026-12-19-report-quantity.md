# Report ranks by quantity, not by answer text

Status: ready-for-agent

Branch: `feat/report-quantity`, cut from `develop`. UI only. No sheet contract change, no manual
sheet step.

Source: `docs/plans/2026-12-16-architecture-review/01-report-numeric-answers.md`, grilled 2026-12-19.
Vocabulary: **Quantity** in `GLOSSARY.md`.

## Problem

The Report (`ui/src/services/report/engine.ts`) ranks, sums and shares lines by `num`, which takes
the first number out of a fact's formatted answer text. Changing a formatter silently reorders or
mis-sums the Report with no failing test. Share facts make it worse: `num("13.3 (8 of 60)")` is the
percent, not the count. And the totals and "Others" the engine writes are `String(sum)`, so they show
`12345` beside rows that read `1,234`.

## Decisions

1. `Answer` (`ui/src/services/stats/facts.ts`) gets an optional `quantity?: number`: the one number
   the answer is about, set by the fact next to its text. A list of names has none.
2. Money answers rank and sum on rupiah. USD stays text only.
3. A share answer's quantity is the part count (`8` in `"13.3 (8 of 60)"`), not the percent.
4. Only facts the Report uses set a quantity. Facts used only by the Facts page don't change.
5. `rules.ts` gets `count(n, rows?, tied?)`: `{ ...reply(formatCount(n), rows, tied), quantity: n }`.
   Money, percent, share and other facts write `{ ...reply(text, rows, tied), quantity }`. `reply`
   keeps its signature.
6. Custom report lines use the same shape: `Run.compute` and `RowsRun.rows` return
   `{ answer, quantity? }` (rows: `{ label, answer, quantity? }`), hero lines included. `num` is
   deleted.
7. The engine throws when a line it does maths on has a non-null answer but no quantity. "Maths" is
   bar shares, `top` ranking and the "Others" row, and `total: 'sum'`. The error names the line's
   fact id or label. `groups.test.ts` runs every group, so a missing quantity fails a test.
8. `isNothing` does not throw: a row is nothing when its answer is null or its quantity is 0. A
   text row with no quantity counts as something.
9. The engine formats what it writes itself: "Others" and a `'sum'` total go through `formatCount`,
   or `formatMoney`'s rupiah-only form if the block is money. In practice only the spending block
   sums money, and it uses a fact total rather than `'sum'`. Check it, and keep `formatCount` if no
   `'sum'` block is money.
10. `Row` carries the quantity next to `value` so `build` and `isNothing` read it. The page
    (`GroupBody.vue`) keeps rendering `value` text.

## Out of scope

- `GroupBody.vue`'s `money()` regex that splits `($…)` off for styling. It is a text coupling too,
  but layout only. Leave it, and note it in `docs/state/ui-report.md`.
- Merging Report and Facts. Adding a quantity is not the "structured answers" move that ADR 0013's
  Revisit-when names.

## Docs

- ADR 0013: amend in place with a dated 2026-12-19 note. Lines do call `Fact.compute` (the code
  drifted from "do not call `Fact.compute`"). They read its answer text for display and its quantity
  for ranking, sums and shares. A quantity is not the structured-answer move, so Report and Facts
  stay separate.
- ADR 0017: one line saying `Answer` may also carry a `quantity`, which the Facts card ignores.
- `docs/state/ui-report.md` and `docs/state/ui-stats.md` via `/sync-state` when done.

## Tests

- `engine.test.ts`: drop the `num` cases. Assert ranking and "Others" by quantity, a formatted
  `'sum'` total (`1,234`, not `1234`), and the throw for a bar line whose answer has no quantity.
- `groups.test.ts`: replace its `num(block.total!.value)` with the total row's quantity. Every group
  must still compute without throwing on the fixtures.
- Fact tests stay green unchanged. Answer text does not change.

## Done when

`num` is gone, nothing in `services/report/` parses answer text, every group passes
`groups.test.ts`, and `yarn test`, `yarn typecheck` and `yarn lint` pass in `ui/`.
