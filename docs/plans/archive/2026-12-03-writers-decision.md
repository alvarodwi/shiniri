# Writers decision: skip-existing holds for the CLI only

Branch: ride with `fix/hardening` or its own `docs/writers-decision`. Docs only.

## Problem

Root `CLAUDE.md` says each writer "skips what the sheet already has, keyed on column A. A rerun must
never duplicate rows." In code that holds only for the CLI callers of `write_rows`
(`sheets.py`), not for `writeTabsAtEnd` (`tabWriter.ts`). UI forms are one-shot appends the owner
submits; nothing reruns them. Owner decision: amend the doc from the code, do not add dedupe to the
UI writer.

## Steps

1. Confirm in code: read `tabWriter.ts` and `sheets.py` and list exactly which checks each does
   (headers, next empty row, target empty, one batch with the AuditLog row, skip by column A).
2. Add `docs/decisions/0014-ui-writer-does-not-dedupe.md`: context (the mismatch), decision (CLI
   callers dedupe on column A because `watch` reruns; UI does not because a form submits once),
   consequence (a double submit in the UI makes two rows; the owner fixes by hand, matching
   "owner edits the sheet").
3. Edit root `CLAUDE.md` sheet-contract bullets: split "Each writer skips..." into "CLI writes skip
   what the sheet already has, keyed on column A. UI form writes do not (decision 0014)."
4. `docs/state/sheet-writer.md`: remove the Known gap, point to 0014.
5. Link 0014 from `docs/decisions` index if one exists.

## Done when

`CLAUDE.md`, the state doc and the decision agree with the code, and no Known gap mentions it.
