# Report ranks by parsing formatted answer text

Status: ready-for-agent

## Files

- `ui/src/services/report/engine.ts`: `num` (line 20) takes "the first number in an answer, commas
  dropped", e.g. `"Rp482,333 ($29.97)"`. It drives ranking, top-N "rest" sums, shares and the
  all-zero check.
- `ui/src/services/stats/format.ts`: the formatters that write those answers.
- `ui/src/services/stats/facts.ts`: the `Answer` type (`{ answer, breakdown }`, ADR 0017).

## Friction

A fact's formatter and the Report's arithmetic are coupled through display text. Changing a format
(`formatSignedShort`, k/M suffixes, a leading label) silently reorders or mis-sums the Report, with no
type error and no failing fact test. The contract is hidden.

## Direction

Give `Answer` a numeric `value` (or put it on the breakdown) that the fact sets next to its text, and
let the Report read that. This extends ADR 0017; it does not re-open ADR 0013 (Report is separate
from Facts).

## Benefit

Locality: the number lives where it's computed. `engine.test.ts` stops asserting on string-number
extraction.

## Open questions

- Which facts the Report uses would need a `value`; is it optional, and what does the Report do
  without one?
- Money answers carry two currencies: which one ranks?

## Comments

2026-12-19: grilled. Spec: `docs/plans/archive/2026-12-19-report-quantity.md`. Shipped on `feat/report-quantity`.
