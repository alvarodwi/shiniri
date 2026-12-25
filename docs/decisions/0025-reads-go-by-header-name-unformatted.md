# 0025: Reads go by header name, unformatted

## Context

The UI read tabs four ways: columnar by header name, positional with an exact header check, raw
`getValues` (some formatted), and hand-rolled `indexOf` lookups. Formatted reads broke Raid Rush
when SoloRaid dates came back as "Mon YYYY" text (`bf59b1c`). Exact header checks on reads failed
whenever the owner added or reordered a column the read never used.

## Decision

- Every UI read goes through `readTabs` (`ui/src/services/sheets/tabReader.ts`): columns looked up
  by header name, fetched `UNFORMATTED_VALUE`, padded to the tab's longest column.
- A read fails only when a column it asks for is missing. A column can be marked optional.
- The exact header check (`checkHeaders`) runs only on writes, in `tabWriter`.
- Metadata blocks (a header row that isn't row 1) are the one exception, read by `outpost.ts`.

## Rejected

- Exact header check on reads: safer against a renamed column, but breaks reads over unrelated
  hand edits. A renamed column still fails, because its name is asked for.
- Positional parsing over `string[][]`: smaller to adopt, but every parser keeps column indexes
  that drift from the sheet.
- Formatted reads: display formats leak into parsing.

## Consequence

A read never notices an extra or reordered column. Parsers read cells by name only.
