# 0014 The UI writer does not skip rows the sheet already has

## Context

Root `CLAUDE.md` said every writer skips what the sheet already has, keyed on column A. In code that
holds only for CLI callers of `write_rows` (`unless_last_a`, or filtering against logged ids first).
`writeTabsAtEnd` checks headers, the next empty row and an empty target, then does one batch with its
`AuditLog` row, but never skips by column A.

## Decision

- CLI writes skip by column A, because `watch` reruns and must never duplicate rows.
- UI form writes do not. A form is a one-shot append the owner submits; nothing reruns it.
- The contract in `CLAUDE.md` says so. The code is not changed.

## Consequences

A double submit in the UI makes two rows. The owner fixes it by hand, as with any logged row.

## Rejected

Dedupe in `writeTabsAtEnd`: a form has no natural key in column A (two real pulls can match), so a
skip would drop legitimate rows. The Anomaly store already locks a game day on its own.
