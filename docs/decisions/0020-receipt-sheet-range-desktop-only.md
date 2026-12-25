# 0020: The save receipt shows the sheet range on desktop only

## Context

The note after a save (Anomaly) listed the written range, such as `'Anomaly'!A6:I15`. It is developer
notation, and on a phone the owner cannot act on it: sheet links are hidden there (`ui/CLAUDE.md`, UI).

## Decision

The receipt reads "Saved N runs" / "Saved N gear pieces" everywhere. The range stays as small text from the
`sm` breakpoint up, where the sheet link is also shown, so it can be checked against the sheet.

## Rejected

- Removing the range: loses the quick check against the sheet that the pre-merge test relies on.
- Showing it on phones: jargon with no way to follow it.

Do not flag the missing range on phones in critique.
